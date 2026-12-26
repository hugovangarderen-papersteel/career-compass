//! What the 3D compass behind the window shows (vendor/compass/compass.js), and the two screens
//! built around it: Home, with her own compass once her profile is hers, and the companies that
//! suit her, one at a time on the map. Without WebGL these screens work the same, without the
//! picture. The map gets the companies' places only; her home is the town in her own profile.

use super::{api, axis_label, code_nl, items, nl, s, source, Screen, COMPANIES, KOMPAS, LIST};
use crate::explore::{ranked_ids, save_ranking};
use leptos::prelude::*;
use leptos::task::spawn_local;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

#[wasm_bindgen(inline_js = r#"
export function stage_set(text) {
  window.ccStage = JSON.parse(text);
  document.body.dataset.view = window.ccStage.view;
  document.body.classList.toggle("wide", !!window.ccStage.wide && !window.ccStage.none);
  window.dispatchEvent(new Event("cc-stage"));
}
export function picked(ev) { return ev.detail; }
export function newest() {
  const all = document.querySelectorAll(".bubble.kompas");
  if (all.length) all[all.length - 1].scrollIntoView({ block: "start" });
}
export function hour() { return new Date().getHours(); }
"#)]
extern "C" {
    fn stage_set(text: &str);
    fn picked(ev: JsValue) -> usize;
    fn hour() -> u32;
    /// Brings the newest thing Kompas said to the top of the window.
    pub fn newest();
}

/// `view`: home, talk, listen, check, mine, companies, or off (no compass, full-width page).
pub fn show(v: Value) {
    stage_set(&v.to_string());
}

/// The compass during the conversation: one light in the rim for each thing that is clear.
pub fn talking(intake: &Value, listening: bool) {
    let clear: Vec<usize> = items(&intake["topics"])
        .iter()
        .enumerate()
        .filter(|(_, t)| t["clear"] == true)
        .map(|(i, _)| i + 1)
        .collect();
    show(json!({"view": if listening { "listen" } else { "talk" }, "clear": clear}));
}

/// Her own compass, made from her approved profile: her strongest points at the four points of
/// the star (the stronger, the longer), and a sentence she said herself engraved around it.
pub fn mine(profile: &Value) -> Value {
    let mut strong = items(&profile["strengths"]);
    strong.sort_by_key(|x| std::cmp::Reverse(x["rank"].as_u64().unwrap_or(0)));
    let words: Vec<Value> = strong
        .iter()
        .take(4)
        .map(|x| json!({"text": s(&x["skill"]), "rank": x["rank"].as_u64().unwrap_or(3)}))
        .collect();
    let sentence = items(&profile["voice_sample"])
        .iter()
        .map(|t| s(&t["text"]))
        .filter(|t| (12..=95).contains(&t.chars().count()))
        .max_by_key(|t| t.chars().count())
        .unwrap_or_default();
    json!({"words": words, "sentence": sentence})
}

fn greeting() -> &'static str {
    match hour() {
        5..=11 => "Good morning",
        12..=17 => "Good afternoon",
        _ => "Good evening",
    }
}

/// Home: always one next step. Once her profile is hers, her own compass and her own words.
#[component]
pub fn Start(set_screen: WriteSignal<Screen>, go: impl Fn(usize) + Copy + Send + Sync + 'static) -> impl IntoView {
    let v = RwSignal::new(Value::Null);
    let note = RwSignal::new(None::<String>);
    show(json!({"view": "home"}));
    spawn_local(async move {
        match api("GET", "/intake", None).await {
            Ok(x) => {
                let p = &x["profile"];
                if p["status"] == "approved" {
                    show(json!({"view": "mine", "mine": mine(&p["data"])}));
                }
                v.set(x);
            }
            Err(e) if e == "unauthorized" => set_screen.set(Screen::Login),
            Err(e) => note.set(Some(nl(&e))),
        }
    });
    // Straight into the conversation; when Kompas is away, its own page says so.
    let busy = RwSignal::new(false);
    let begin = move |_| {
        busy.set(true);
        spawn_local(async move {
            match api("POST", "/intake/start", None).await {
                Err(e) if e != "kompas_offline" && e != "cap_reached" => {
                    busy.set(false);
                    note.set(Some(nl(&e)));
                }
                _ => go(KOMPAS),
            }
        });
    };
    let step = move |title: String, text: &'static str, button: &'static str, page: usize| {
        view! {
            <h1>{title}</h1>
            <p class="lead">{text}</p>
            <button class="big" on:click=move |_| go(page)>{button}</button>
        }
    };
    view! {
        {move || note.get().map(|n| view! { <p class="error">{n}</p> })}
        {move || {
            let x = v.get();
            if x.is_null() {
                return view! { <h1>{greeting()}</h1> }.into_any();
            }
            if x["profile"]["status"] == "approved" {
                let d = x["profile"]["data"].clone();
                let pitch = s(&d["pitch"]["text"]);
                let sentence = s(&mine(&d)["sentence"]);
                return view! {
                    <h1>"This is your compass"</h1>
                    <p class="lead">"It is made from what you told Kompas: what you are best at, at its four points, the strongest one the longest."</p>
                    {(!sentence.is_empty()).then(|| view! { <blockquote class="own">{format!("“{sentence}”")}</blockquote> })}
                    <div class="row start">
                        <button class="big" on:click=move |_| go(COMPANIES)>"See your companies"</button>
                        <button class="big secondary" on:click=move |_| go(LIST)>"My list"</button>
                    </div>
                    {(!pitch.is_empty()).then(|| view! {
                        <details class="card"><summary>"Your story, the way you would tell it"</summary><p>{pitch}</p></details>
                    })}
                    <button class="link" on:click=move |_| go(KOMPAS)>"Read your whole profile"</button>
                }
                .into_any();
            }
            match (x["status"].as_str().unwrap_or("none"), x["ready"] == true) {
                ("playback", _) => step(greeting().into(),
                    "Kompas wrote down who you are, from your own words. Read it when you have a quiet moment, and change whatever does not feel right.",
                    "Read what Kompas wrote", KOMPAS).into_any(),
                ("active", true) => step(greeting().into(),
                    "Kompas has a good picture of you now. You can have your profile made, or just keep talking.",
                    "Go to Kompas", KOMPAS).into_any(),
                ("active", false) => step(greeting().into(),
                    "You and Kompas were in the middle of a conversation. Everything you said is saved. Carry on whenever you feel like it.",
                    "Carry on talking", KOMPAS).into_any(),
                _ => view! {
                    <h1>{greeting()}</h1>
                    <p class="lead">"Kompas would like to get to know you: how you work, what you love doing and what you want next. Not an interview, just a conversation."</p>
                    <button class="big" disabled=move || busy.get() on:click=begin>
                        {move || if busy.get() { "One moment…" } else { "Start talking" }}
                    </button>
                    <p class="meta">"Talk or type. Stop whenever you like: everything is saved."</p>
                }
                .into_any(),
            }
        }}
    }
}

/// What a fact is about, where its value does not say so itself.
fn fact_label(field: &str) -> &'static str {
    match field {
        "customer" => "They work for: ",
        "founded" => "Started in ",
        "address" => "You find them at ",
        "headcount" => "How many people: ",
        _ => "",
    }
}

/// Gives each pick its row of the grid: where they are, how far, which sector.
fn place(picks: &mut [Value], grid: &[Value]) {
    for p in picks {
        p["row"] = grid
            .iter()
            .find(|r| r["id"] == p["company_id"])
            .cloned()
            .unwrap_or(Value::Null);
    }
}

/// The company fits the picture of the map (the Netherlands and just across the border).
fn on_map(r: &Value) -> bool {
    let (lat, lon) = (r["lat"].as_f64().unwrap_or(0.0), r["lon"].as_f64().unwrap_or(0.0));
    (50.7..53.6).contains(&lat) && (3.3..7.3).contains(&lon)
}

/// This week's companies, one at a time: the compass flies to each. Locked until her profile is
/// approved: never an empty or made-up list.
#[component]
pub fn ForYou(
    set_screen: WriteSignal<Screen>,
    /// Opens "Write to them" with this company picked.
    #[prop(into)]
    write: Callback<String>,
) -> impl IntoView {
    let v = RwSignal::new(Value::Null);
    let busy = RwSignal::new(false);
    // How many cards there were when she last asked for more and nothing new came.
    let dry = RwSignal::new(false);
    let rows = RwSignal::new(Vec::<Value>::new());
    let cards = RwSignal::new(Vec::<Value>::new());
    let home = RwSignal::new(String::new());
    let at = RwSignal::new(0usize);
    let wide = RwSignal::new(false);
    let kept = RwSignal::new(Vec::<String>::new());
    let detail = RwSignal::new(Value::Null);
    let note = RwSignal::new(None::<String>);
    let reason = RwSignal::new(String::new());
    let fail = move |e: String| match e.as_str() {
        "unauthorized" => set_screen.set(Screen::Login),
        "revoked" => set_screen.set(Screen::Unpaired(Some(nl(&e)))),
        _ => note.set(Some(nl(&e))),
    };
    show(json!({"view": "home"}));
    spawn_local(async move {
        let x = match api("GET", "/matching", None).await {
            Ok(x) => x,
            Err(e) => return fail(e),
        };
        if x["locked"] != true {
            // Where they are, how far, and what they do comes from the companies grid.
            let all = json!({"filter": {"size": "", "sector": "", "ring": "", "role": ""}});
            let grid = api("POST", "/matching/grid", Some(all))
                .await
                .map_or(vec![], |g| items(&g["rows"]));
            if let Ok(i) = api("GET", "/intake", None).await {
                home.set(s(&i["profile"]["data"]["home_base"]["city"]));
            }
            if let Ok(r) = api("GET", "/matching/ranking", None).await {
                kept.set(ranked_ids(&r));
            }
            let mut picks = items(&x["digest"]);
            if picks.is_empty() {
                picks = items(&x["ranked"]).into_iter().take(10).collect();
            }
            place(&mut picks, &grid);
            rows.set(grid);
            cards.set(picks);
        }
        v.set(x);
    });
    // The stage follows the card she is looking at. A company without a known place keeps the map
    // in view, whole.
    Effect::new(move |_| {
        let cs = cards.get();
        let placed: Vec<&Value> = cs.iter().filter(|c| on_map(&c["row"])).collect();
        if placed.is_empty() {
            return;
        }
        let now = cs.get(at.get()).map(|c| s(&c["company_id"])).unwrap_or_default();
        let here = placed.iter().position(|c| s(&c["company_id"]) == now);
        let list: Vec<Value> = placed
            .iter()
            .map(|c| {
                json!({"id": c["company_id"], "name": s(&c["name"]), "city": s(&c["row"]["city"]),
                       "lat": c["row"]["lat"], "lon": c["row"]["lon"]})
            })
            .collect();
        show(json!({"view": "companies", "companies": list, "home": home.get(),
                    "at": here.unwrap_or(0), "wide": wide.get() || here.is_none(), "none": here.is_none()}));
    });
    let turn_to = move |i: usize| {
        at.set(i);
        wide.set(false);
        detail.set(Value::Null);
        note.set(None);
        super::scroll_to(0.0, 0.0);
    };
    let tapped = window_event_listener_untyped("cc-pick", move |ev| {
        let i = picked(ev.into());
        let cs = cards.get_untracked();
        let id = cs
            .iter()
            .filter(|c| on_map(&c["row"]))
            .nth(i)
            .map(|c| s(&c["company_id"]));
        if let Some(i) = id.and_then(|id| cs.iter().position(|c| s(&c["company_id"]) == id)) {
            turn_to(i);
        }
    });
    on_cleanup(move || tapped.remove());
    let open = move |id: String| {
        spawn_local(async move {
            match api("GET", &format!("/matching/companies/{id}"), None).await {
                Ok(x) => {
                    reason.set(String::new());
                    detail.set(x)
                }
                Err(e) => fail(e),
            }
        })
    };
    let thumb = move |id: String, up: bool| {
        let r = reason.get();
        if !up && r.trim().is_empty() {
            note.set(Some(
                "Say in a few words why it is not for you; that is what Kompas learns from.".into(),
            ));
            return;
        }
        spawn_local(async move {
            let body = json!({"company_id": id, "up": up, "reason": r});
            match api("POST", "/matching/feedback", Some(body)).await {
                Ok(_) => {
                    note.set(Some("Thank you. Kompas takes it along from now on.".into()));
                    open(id);
                }
                Err(e) => fail(e),
            }
        })
    };
    // Ten more when she is in the mood; the compass flies to the first new one.
    let more = move |_| {
        busy.set(true);
        note.set(None);
        spawn_local(async move {
            let before = cards.get_untracked().len();
            let got = match api("POST", "/matching/more", None).await {
                Ok(m) => m["added"].as_u64().unwrap_or(0),
                Err(e) => {
                    busy.set(false);
                    return fail(e);
                }
            };
            if got == 0 {
                dry.set(true);
                note.set(Some("These are all the companies Kompas knows for you right now. New ones are added as they are found. Know one yourself? Paste its website under More, All companies.".into()));
            } else if let Ok(x) = api("GET", "/matching", None).await {
                let mut picks = items(&x["digest"]);
                place(&mut picks, &rows.get_untracked());
                cards.set(picks);
                turn_to(before);
            }
            busy.set(false);
        })
    };
    let keep = move |id: String| {
        let mut ids = kept.get();
        match ids.iter().position(|x| *x == id) {
            Some(i) => {
                ids.remove(i);
            }
            None => ids.push(id),
        }
        kept.set(ids.clone());
        save_ranking(ids, || {}, fail);
    };
    view! {
        {move || {
            let x = v.get();
            if x.is_null() {
                return view! { <h1>"One moment…"</h1> }.into_any();
            }
            if x["locked"] == true {
                return view! {
                    <h1>"Companies that suit you"</h1>
                    <p class="lead">"They appear here once Kompas knows you and you have said that your profile is right."</p>
                }
                .into_any();
            }
            let cs = cards.get();
            let n = cs.len();
            let Some(c) = cs.get(at.get().min(n.saturating_sub(1))).cloned() else {
                return view! {
                    <h1>"Companies that suit you"</h1>
                    <p class="lead">"Kompas is looking for them right now. Have another look in a few minutes."</p>
                }
                .into_any();
            };
            let id = s(&c["company_id"]);
            let row = c["row"].clone();
            let sector = code_nl(&s(&row["sector"]));
            let what = match (sector.is_empty(), s(&row["city"])) {
                (true, city) => city,
                (_, city) if city.is_empty() => sector,
                (_, city) => format!("{sector} in {city}"),
            };
            let far = row["travel_min"].as_u64().map_or(String::new(), |m| format!(", about {m} minutes by car"));
            let sig = c["signal"].clone();
            let (id_keep, id_is, id_write, id_more) = (id.clone(), id.clone(), id.clone(), id);
            let last = at.get() + 1 == n;
            view! {
                <p class="meta">{format!("Company {} of {n} this week", at.get() + 1)}</p>
                <h1>{s(&c["name"])}</h1>
                <p class="lead">{format!("{what}{far}")}</p>
                {(!s(&c["why_her"]).is_empty()).then(|| view! {
                    <div class="why"><h2>"Why it suits you"</h2><p>{s(&c["why_her"])}</p></div>
                })}
                {(!s(&c["why_them"]).is_empty()).then(|| view! { <p>{s(&c["why_them"])}</p> })}
                {(!s(&sig["detail"]).is_empty()).then(|| view! {
                    <p class="meta">{format!("Just now: {} ({})", s(&sig["detail"]), s(&sig["dated"]))}{source(&sig["source_url"])}</p>
                })}
                {move || note.get().map(|t| view! { <p class="meta" role="status">{t}</p> })}
                <div class="row start">
                    {if last && !dry.get() {
                        view! {
                            <button class="big" disabled=move || busy.get() on:click=more>
                                {move || if busy.get() { "One moment…" } else { "Show me 10 more" }}
                            </button>
                        }
                        .into_any()
                    } else {
                        view! {
                            <button class="big" on:click=move |_| turn_to((at.get() + 1) % n)>
                                {if last { "Back to the first" } else { "Next company" }}
                            </button>
                        }
                        .into_any()
                    }}
                    <button class="big secondary" aria-pressed=move || kept.get().contains(&id_is).to_string()
                        on:click=move |_| keep(id_keep.clone())>
                        {
                            let id = id_more.clone();
                            move || if kept.get().contains(&id) { "On my list ✓" } else { "Keep this one" }
                        }
                    </button>
                </div>
                <div class="row start links">
                    <button class="link" on:click={
                        let id = id_more.clone();
                        move |_| if detail.get().is_null() { open(id.clone()) } else { detail.set(Value::Null) }
                    }>{move || if detail.get().is_null() { "Tell me more" } else { "Show less" }}</button>
                    <button class="link" on:click=move |_| write.run(id_write.clone())>"Write to them"</button>
                    {on_map(&row).then(|| view! {
                        <button id="whole-map" class="link" on:click=move |_| { wide.update(|w| *w = !*w); super::scroll_to(0.0, 0.0); }>
                            {move || if wide.get() { "Back to this company" } else { "Show the whole map" }}
                        </button>
                    })}
                    {(!last && !dry.get()).then(|| view! {
                        <button class="link" disabled=move || busy.get() on:click=more>"Add 10 more companies"</button>
                    })}
                </div>
                {(!on_map(&row)).then(|| view! { <p class="meta">"Their address isn't known yet, so they are not on the map."</p> })}
            }
            .into_any()
        }}
        {move || {
            let d = detail.get();
            let c = d["company"].clone();
            let id = s(&c["id"]);
            (!id.is_empty()).then(|| {
                let fit = d["fit"].clone();
                let verdict = match (fit["score"].as_f64(), s(&fit["excluded"])) {
                    (_, ex) if !ex.is_empty() => format!("Left out: {ex}"),
                    (Some(sc), _) => format!("Fit {sc:.0} of 100 · {}", s(&fit["axes"]["travel"])),
                    _ => "Not scored yet".to_string(),
                };
                let thumbed = match d["thumb"]["up"].as_bool() {
                    Some(true) => "You said: more like this.".to_string(),
                    Some(false) => format!("You said it is not for you: {}", s(&d["thumb"]["reason"])),
                    None => String::new(),
                };
                let (up_id, down_id) = (id.clone(), id);
                let facts = items(&d["facts"]);
                // One subject at a time, in the words of their own pages, each with its source.
                let about = |fields: &[&str]| {
                    facts
                        .iter()
                        .filter(|f| fields.contains(&s(&f["field"]).as_str()))
                        .map(|f| view! {
                            <p class="fact">{format!("{}{}", fact_label(&s(&f["field"])), s(&f["value"]))}{source(&f["source_url"])}</p>
                        })
                        .collect_view()
                };
                let has = |fields: &[&str]| facts.iter().any(|f| fields.contains(&s(&f["field"]).as_str()));
                let people = items(&d["people"]);
                let events = items(&d["events"]);
                let mission = s(&c["mission_summary"]);
                const WHAT: &[&str] = &["product", "customer"];
                const TEAM: &[&str] = &["headcount", "workforce"];
                const REST: &[&str] = &["founded", "address", "other"];
                view! {
                    <div class="card">
                        <h2>"What they do"</h2>
                        {(!mission.is_empty()).then(|| view! { <p>{mission.clone()}</p> })}
                        {about(WHAT)}
                        <p><a href=s(&c["website"]) target="_blank" rel="noopener noreferrer">"See their website"</a></p>

                        <h3>"The people there"</h3>
                        {about(TEAM)}
                        {people.iter().map(|p| view! {
                            <p class="fact">{format!("{}, {}", s(&p["name"]), s(&p["role"]))}{source(&p["source_url"])}</p>
                        }).collect_view()}
                        {(people.is_empty() && !has(TEAM)).then(|| view! {
                            <p class="meta">"Their website doesn't say anything about this yet. A good question for a first conversation."</p>
                        })}

                        {(!events.is_empty()).then(|| view! { <h3>"What they have been doing"</h3> })}
                        {events.iter().map(|e| view! {
                            <p class="fact">{format!("{}: {}", s(&e["date"]), s(&e["title"]))}{source(&e["source_url"])}</p>
                        }).collect_view()}

                        {has(REST).then(|| view! { <h3>"Good to know"</h3> })}
                        {about(REST)}

                        <h3>"What do you think?"</h3>
                        {(!thumbed.is_empty()).then(|| view! { <p class="meta">{thumbed}</p> })}
                        <div class="row start">
                            <button class="secondary" on:click=move |_| thumb(up_id.clone(), true)>"More like this"</button>
                        </div>
                        <input type="text" aria-label="Not for me, because" placeholder="Not for me, because…" bind:value=reason/>
                        <div class="row start">
                            <button class="secondary" on:click=move |_| thumb(down_id.clone(), false)>"Not for me"</button>
                        </div>

                        <details>
                            <summary>"How Kompas worked out the fit"</summary>
                            <p>{verdict}</p>
                            {items(&fit["axes"]["axes"]).into_iter().map(|a| view! {
                                <p class="fact">{format!("{}: {:.0}%, counts for {:.0}%. {}",
                                    axis_label(&s(&a["axis"])),
                                    a["score"].as_f64().unwrap_or(0.0) * 100.0,
                                    a["weight"].as_f64().unwrap_or(0.0) * 100.0,
                                    s(&a["reason"]))}</p>
                            }).collect_view()}
                            {items(&fit["axes"]["penalty_reasons"]).into_iter().map(|p| view! {
                                <p class="fact">{format!("Lower because you said: {}", s(&p))}</p>
                            }).collect_view()}
                        </details>
                    </div>
                }
            })
        }}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn her_compass_takes_the_four_strongest_and_her_own_sentence() {
        let p = json!({"strengths": [
            {"skill": "calm", "rank": 2}, {"skill": "connecting", "rank": 5}, {"skill": "planning", "rank": 3},
            {"skill": "teaching", "rank": 4}, {"skill": "writing", "rank": 1}],
            "voice_sample": [{"text": "Short."}, {"text": "I first let both sides finish talking."}]});
        let m = mine(&p);
        let names: Vec<String> = items(&m["words"]).iter().map(|w| s(&w["text"])).collect();
        assert_eq!(names, ["connecting", "teaching", "planning", "calm"]);
        assert_eq!(m["sentence"], "I first let both sides finish talking.");
        assert_eq!(mine(&json!({})), json!({"words": [], "sentence": ""}));
    }

    #[test]
    fn only_places_near_the_netherlands_go_on_the_map() {
        assert!(on_map(&json!({"lat": 52.1, "lon": 5.1})));
        assert!(!on_map(&json!({"lat": 40.7, "lon": -74.0})));
        assert!(!on_map(&Value::Null));
    }
}
