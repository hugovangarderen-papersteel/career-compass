# Changelog

## Unreleased

- **The seed list keeps the news.** Importing companies now also stores where each one is from and
  its dated sign (new owner, new funding, a hospital contract), with the source. The sign counts
  for "why now". A foreign company without a Dutch address gets no point on the map. Server only.

## 0.0.9

- **A new look.** A brass ship's compass in 3D stands beside every page: it lights up as Kompas
  gets to know her, and it flies over a 3D map of the Netherlands to each company. Larger type,
  one clear next step per page, a calm bar on top and a "Bigger text" button. Everything beyond
  Home and Kompas appears once her profile is approved.
- **A newer Kompas.** Kompas and the emails now run on Claude Sonnet 5.6 (was 5.5), at the same
  price per word. Server only.
- **Her own compass.** After she approves her profile, Home shows a compass made from it: her four
  strongest strengths at the four points and a sentence of her own engraved around the dial.
- **Ten a week, and ten more.** The week now holds ten companies she has not seen before (was five,
  which could repeat). "Show me 10 more" adds another ten whenever she is in the mood.
- **A company as a story.** What they do, the people there, what they have been doing, and what is
  good to know, each with its source. Reading a site now also picks up what it says about its team
  as a group (average age, how long people stay). Never about one person.
- **Her list, with her own words.** "Keep this one" puts a company on her list, where she can note
  what she likes about it. "Write to them" goes straight from a company to its email.
- **Emails with heart.** The first email now also says why this work matters to her, from her own
  profile. It never brings up her age unless she asks for it.
- **A conversation, not an interview.** Kompas no longer walks through eight fixed steps with a
  question in every message. It responds to what she says, follows her stories in any order, comes
  back to earlier things and is honest about what it notices. The same seven things still end up in
  her profile; the server now keeps track of which are clear, whatever the order. "Step 1 of 8" is
  gone: she only sees what Kompas knows about her so far. A conversation that was already started
  simply goes on.

## 0.0.8

- **Update report.** After its quiet update check at launch, the app tells the server which version
  it runs, whether an update was installed or failed (with the error), and whether it runs from
  the Applications folder. Hugo sees this in the device list; nothing changes on her screen.

## 0.0.7

Phase 5: the map and polish.

- **Map.** Every company with a known address on a map (MapLibre on OpenFreeMap tiles, with the
  OpenStreetMap credit). Each point is coloured by the road time already worked out for it:
  within your travel limit, further away, or not known yet. Your home address never reaches the app.
- **Companies grid.** All companies in one table with filters for size, sector, travel and type of
  role, and your fit, travel time and the role forms each company shows signs of.
- **My ranking.** Pick the companies you like most and put them in your own order. It is saved with
  your account and comes first in the company list.
- **Stories & media.** The news and media found while reading the companies' pages, newest first,
  each with its source.
- **Settings.** Text size in three steps and a high-contrast mode, saved with your account.
- **Your week is ready.** A "New" badge on This week, and a Mac notification, when a new digest arrives.
- **First login.** An account without a password yet is pointed to "Choose a password" as soon as the
  email address is filled in.
- **Company reading.** Companies with many pages no longer get their answer cut off.
- English copy review of every screen.
