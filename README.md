# Kaansen

**Can you beat AI by ear?** Hear a payment, a train announcement or a chai order. Make your pick and compare it with a speech recognizer that received the same sound. The app never records the player. All scenarios are fictional.

## Quick start

Use Node.js 24 and npm. Extract the whole ZIP, including its hidden `.cache/samples` directory. In the folder containing `package.json`, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production build use `npm run build` followed by `npm start`. No database or Python installation is needed to play.

This handoff includes 13 WAV samples. If you have a checkout without recordings, install curl and FFmpeg and run `npm run samples`. This fetches the three excerpts and ten language samples from Sarvam. Audio that differs byte-for-byte may need regenerated offline transcripts.

### Live Sarvam mode

Provide a server secret named `sarvam` or `SARVAM_API_KEY`. For local development, copy `.env.example` to `.env.local` and set `SARVAM_API_KEY` there. Restart the server. Use [Sarvam's key management](https://indus.sarvam.ai/key-management) for credentials. Never put a key in the source, client bundle, a NEXT_PUBLIC_ variable or an export.

With a key, opening Play can synthesize the first alert and submitting an answer triggers live analysis. **How to play → Start sample game** switches to the published clips for the rest of the current game, including new sets until you change modes or refresh. You can also select **Use published examples** in Studio. Start with no key for a completely offline game after installation.

Sarvam usage incurs charges. Replaying or downloading a cached clip costs no extra calls. New live challenges and analyses each require multiple requests. The server limits its own outbound Sarvam traffic to 180 requests per rolling hour by default. Change `SARVAM_REQUESTS_PER_HOUR` to suit your credit budget. This limit counts requests across one running process and resets on restart. It is a guard against accidental use. For any public deployment also add authentication, quotas, a provider spending limit and shared storage.

## Play the demo

1. **Play** loads three rounds. Press Space or tap play. Use the four choices or A–D. The first submitted answer locks. The replay arrow returns to the start.
2. **Noise Arena** mixes the voice with a station, traffic or market at 25%, 50%, 75% or 100%. Changing the mix requires another listen. The app, recognizer and report all use the same deterministic WAV. Percentages are control positions, independent of system volume.
3. **Voice DNA** shows your pick, the model's reading, the intended answer, the script and transcript. Inspect the quiet and mixed versions, slow playback to 0.75×, or generate a live words-versus-digits comparison. Download the WAVs and JSON together or export JSON alone. Local notes stay in the page until saved or exported.
4. **League** includes practice clips and ten blind rounds in Hindi, Tamil, Bengali, Telugu, Kannada, Marathi, Gujarati, Malayalam, Punjabi and Odia. Blind rounds hide the speaker and language until the answer. Live mode translates a common line and uses language-specific voices.
5. **Studio** lets you choose an opening topic, language and difficulty. Optional adaptive difficulty moves one step up after a correct answer and one step down after a miss. A sample set uses recorded prompts with locally varied choices. Live sets use newly generated scripts.
6. **See score** after the last round compares the player's score with completed model analyses. Select a recording to reopen Voice DNA.

The original film demonstrates two real API-backed rounds recorded using Bulbul v4 Flash before the Pro update. In Hindi at 75% traffic, the player and Saaras both picked ₹1,111. In Tamil, the demo player chose seat 61 and Saaras correctly identified 62. New Studio rounds vary each time.

## Five Sarvam integrations

| Service | Purpose |
| --- | --- |
| Sarvam 105B | Writes Studio announcements and distractors, gives a short explanation and spells out numbers for new variants. |
| Sarvam Translate | Localizes the script and question. The server checks that the numeric target survived translation. |
| Bulbul v4 Pro | Speaks live prompts and comparisons. Generated WAVs are cached by text and voice settings. |
| Saaras v4 | Transcribes the exact mix after the player submits an answer. It never receives the answer script. |
| Sarvam Prism | Chooses a detail from the transcript without the answer key, then classifies discrepancies in a separate comparison. |

### Bulbul v4 Pro

The default for live rounds is `bulbul:v4-pro`. Pro is limited-access. If Sarvam returns its documented Pro access error (HTTP 422), Kaansen switches to v4 Flash and remembers that result for one hour on this server. Restart after enabling Pro to retry sooner. Other errors, including missing credits and timeouts, are surfaced without sending a second request. The footer shows the active model. The words comparison keeps the voice and model that spoke the original.

Kaansen uses the existing REST adapter in `src/lib/provider.ts`. The [Pro guide](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro) specifies a 500-character limit including tags and recommends a 90-second timeout. Pro has a separate set of speaker IDs. Use `SARVAM_PRO_SPEAKER_HI`, `SARVAM_PRO_SPEAKER_TA` and equivalent per-language variables to override them. For Gujarati, Odia and Malayalam the defaults use a multilingual speaker and the requested language code. To explicitly choose Flash, set `SARVAM_MODEL=bulbul:v4-flash`. The Hindi `SARVAM_SPEAKER` and per-language `SARVAM_SPEAKER_TA` style overrides apply to Flash.

After a live answer, Voice DNA offers happy, whispered and confused deliveries if Pro is available. Each new take can consume credits and is generated only on request. These are separate from the scored clip. The ZIP export includes generated takes and the report includes any model warnings. Published samples are unchanged.

A recognition mismatch is a prompt for human review. Prism's displayed probability concerns the selected classification. It cannot establish that the voice was mispronounced. A partial service failure can leave a transcript with a review notice. The first answer and recording remain available.

## Architecture

Next.js App Router, React and TypeScript run on one Node process with writable local disk. The browser uses WaveSurfer to draw the decoded waveform. The server stores a bounded set of rounds for one hour or until restart. The player history and unsaved notes live in the browser tab. Refreshing starts a fresh game.

| Route | Role |
| --- | --- |
| GET /api/rounds | Returns whether a live key is configured. |
| POST /api/rounds | Creates a round. Returns its ID, clip, question and choices. |
| GET /api/clips/[id] | Serves the original or requested scene and level as a WAV. |
| POST /api/rounds/[id]/answer | Locks the first answer and mix. Reveals the script and target. |
| POST /api/rounds/[id]/analyze | Runs one analysis per round. Repeated requests reuse the result. |
| POST /api/rounds/[id]/pro | Generates a Pro delivery of an answered live line. |
| POST /api/rounds/[id]/compare | Synthesizes a spoken-number variant for an answered live numeric round. |
| GET /api/reports/[id] | Returns the answered round and any analysis or comparison. |
| POST /api/reports/[id] | Saves a report only with explicit consent and configured storage. |

Live speech and request metadata stay in `.cache/speech`. The source ZIP excludes generated speech, real credentials, live sessions, build output, movie assets and dependencies. The private film download page is separate from the game.

### Optional research storage

For a private Supabase instance, apply `supabase/setup.sql` and configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. This enables the explicit share action in Voice DNA. The private bucket receives generated voice files, while the database stores the review, mix settings, replay count, notes and consent time. Reports start unverified. Published samples stay local. Without this setup, export locally.

### Audio and attribution

The private sample set includes three excerpts from [Sarvam's Bulbul v4 examples](https://www.sarvam.ai/apis/text-to-speech) and ten Ishita recordings listed in the [Sarvam voice guide](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices). See `scripts/samples.mjs` and `scripts/voices.json` for sources and excerpt ranges. Check rights before publicly redistributing third-party recordings. The three ambience tracks were created for this project.

`assets/transcripts.json` holds Whisper small readings for 49 exact WAVs. The app identifies this precomputed baseline separately from Saaras. It uses a limited number parser, so an ambiguous reading can appear as Unclear. If rebuilding these fixtures, run `node scripts/fixtures.mjs`, install faster-whisper, numpy and scipy, then run `python scripts/transcribe.py /path/to/local-whisper-small "Whisper small"`. Review `.cache/transcripts.json` and copy it into `assets/`. This step is optional for the bundled samples.

The interface uses local DM Sans and Noto fonts, Lucide icons and original SVG illustrations.
