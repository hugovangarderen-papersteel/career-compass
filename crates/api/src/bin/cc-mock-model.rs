//! `cc-mock-model`: a canned stand-in for the model API, so a test account can click through
//! the whole intake on a phone without a model key. Every word is made up and marked as such.
//! cc-api only uses it with CC_MOCK_MODEL=1, and then answers test accounts only.
//! It reports zero tokens, so the monthly meter stays untouched.

use axum::{http::StatusCode, routing::post, Json, Router};
use serde_json::{json, Value};

const QUESTIONS: [&str; 8] = [
    "(test model) Hello, good to meet you. I am Kompas, an AI in this app. Talk or type, whatever is easier. What did you enjoy most this past week?",
    "(test model) You light up when you talk about people. When did you last have that at work?",
    "(test model) You say it as if it were nothing, but nobody left. What did you do that made them stay?",
    "(test model) So you let both sides speak first. Where did you learn to work like that?",
    "(test model) I notice you talk about the ward more than about the meetings. I think that says something.",
    "(test model) A year for your family, and you kept reading along with your field. How would you say that yourself, in one sentence?",
    "(test model) That sounds like you. How far would you travel for a place where you can do this?",
    "(test model) I have come to see someone who calmly brings people together. Press Make my profile whenever you feel like it.",
];

/// The answer the request's schema asks for (the same switch as the test mock).
fn answer(b: &Value) -> Option<Value> {
    let props = &b["output_config"]["format"]["schema"]["properties"];
    Some(if props.get("versions").is_some() {
        json!({"versions": [{"tone": "warm", "subject": "Your recent news", "body": "Hello,

To be upfront: I used an AI assistant to look for health tech companies whose goals match my experience, and yours came out near the top. I read your recent news with interest. In my last role I helped two teams through a merger and nobody left. If my background looks interesting, a short call is the best way to find out whether there is a fit. When would suit you?"}, {"tone": "direct", "subject": "A short call?", "body": "Hello,

To be upfront: I used an AI assistant to look for health tech companies whose goals match my experience, and yours came out near the top. I read your recent news with interest. In my last role I helped two teams through a merger and nobody left. If my background looks interesting, a short call is the best way to find out whether there is a fit. When would suit you?"}, {"tone": "brief", "subject": "Your recent news", "body": "Hello,

To be upfront: I used an AI assistant to look for health tech companies whose goals match my experience, and yours came out near the top. I read your recent news with interest. In my last role I helped two teams through a merger and nobody left. If my background looks interesting, a short call is the best way to find out whether there is a fit. When would suit you? We already work with 200 Hospitals."}], "linkedin": "Hello, an AI search pointed me to your company (test data). I would like to connect.", "phone": "Thank you for calling back (test data)."})
    } else if props.get("next_step").is_some() {
        json!({"summary": "It went well (test data).", "next_step": "Send my CV.", "suggestions": [{"kind": "contact", "name": "Test Person", "role": "Head of Care", "company": "Testco", "website": "", "note": "test data"}]})
    } else if props.get("skills_reason").is_some() {
        json!({"skills": 0.7, "skills_reason": "Her strengths match what this company needs (test data).",
            "mission": 0.6, "mission_reason": "Its mission sits close to her themes (test data).",
            "anti_pref_hit": "", "working_language": "dutch"})
    } else if props.get("clear_topics").is_some() {
        // One more thing is clear after each of her answers, in no fixed order.
        let said = b["messages"]
            .as_array()
            .map_or(0, |m| m.iter().filter(|x| x["role"] == "assistant").count());
        let clear: Vec<usize> = [1, 3, 2, 4, 7, 6, 5].into_iter().take(said).collect();
        json!({"message": QUESTIONS[said.min(QUESTIONS.len() - 1)], "clear_topics": clear})
    } else if props.get("timeline").is_some() {
        json!({
            "timeline": [{"role": "Programme manager (test data)", "org": "Made-up care group", "start": "2015",
                "end": "2024", "scope": "team of 12", "source_ids": ["T2"]}],
            "evidence": [{"id": "E1", "title": "Merger (test data)", "situation": "Two teams had to merge.",
                "task": "Keep the team together.", "action": "She had both sides explain themselves to each other.",
                "result": "Nobody left.", "metric": "0 of 12 left", "skills": ["connecting people"],
                "source_ids": ["T4"]}],
            "strengths": [{"skill": "Connecting people (test data)", "rank": 5, "evidence_ids": ["E1"], "source_ids": ["T4"]}],
            "languages": [{"language": "Dutch", "level": "native", "source_ids": ["T2"]}],
            "anti_prefs": [], "work_style": [{"text": "Calm discussion, then decisive action (test data).", "source_ids": ["T6"]}]
        })
    } else if props.get("home_base").is_some() {
        json!({
            "role_types": [{"value": "interim", "weight": 0.8, "source_ids": ["T8"]}],
            "stages": [{"value": "scaleup", "weight": 0.7, "source_ids": ["T8"]}],
            "mission_themes": [], "work_mode": null, "start_date": null,
            "max_travel": {"minutes": 45, "mode": "car", "source_ids": ["T10"]},
            "hours_per_week": {"min": 24, "max": 32, "source_ids": ["T10"]},
            "subsectors": [{"value": "care_tech", "weight": 0.9, "source_ids": ["T8"]}],
            "home_base": {"city": "Utrecht (test data)", "source_ids": ["T2"]},
            "gap_framing": {"text": "A year caring for family (test data).", "source_ids": ["T12"]}
        })
    } else if props.get("voice_sample").is_some() {
        // A voice sample has to be her own literal words, so it is her longest answer.
        let msg = b["messages"][0]["content"][0]["text"].as_str().unwrap_or_default();
        let (id, own) = msg
            .lines()
            .filter_map(|l| l.strip_prefix('[')?.split_once("] She: "))
            .max_by_key(|(_, t)| t.len())
            .unwrap_or_default();
        json!({
            "pitch": {"text": "(test data) I connect people who at first do not understand each other, and that is how I build care that works.",
                "source_ids": ["T4", "T6"]},
            "voice_sample": [{"text": own, "source_ids": [id]}]
        })
    } else if props.get("updated").is_some() {
        json!({"updated": {"gap_framing": {"text": "(test data) Changed as asked.", "source_ids": ["T2"]}}})
    } else if props.get("facts").is_some() {
        // The quote has to be in the document, so the first line of its text is the one fact.
        let msg = b["messages"][0]["content"][0]["text"].as_str().unwrap_or_default();
        let line = msg
            .split_once("\n\n")
            .map_or("", |x| x.1)
            .lines()
            .find(|l| !l.trim().is_empty());
        json!({"facts": line.map_or(vec![], |l| vec![json!({"kind": "other",
            "text": "(test data) The document's first line.", "snippet": l.trim()})])})
    } else {
        return None;
    })
}

async fn messages(Json(b): Json<Value>) -> (StatusCode, Json<Value>) {
    match answer(&b) {
        Some(input) => (
            StatusCode::OK,
            Json(json!({
                "stop_reason": "end_turn",
                "content": [{"type": "text", "text": input.to_string()}],
                "usage": {"input_tokens": 0, "output_tokens": 0,
                          "cache_creation_input_tokens": 0, "cache_read_input_tokens": 0}
            })),
        ),
        None => (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": {"type": "unknown_tool"}})),
        ),
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let bind = std::env::var("CC_MOCK_BIND").unwrap_or_else(|_| "0.0.0.0:9000".into());
    let app = Router::new().route("/v1/messages", post(messages));
    let listener = tokio::net::TcpListener::bind(&bind).await?;
    axum::serve(listener, app).await?;
    Ok(())
}
