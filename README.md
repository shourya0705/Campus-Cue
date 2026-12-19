# Campus Cue | MITS Gwalior

CampusCue guides students between 73 searchable locations inside the AI / New Building. A student can give a whole route, name one place at a time or open a starting point link and ask for a destination. The app does not track movement.

[Watch the 91-second voice navigation demo](docs/Campus_Cue_Demo.mp4) · [Transcript and timestamps](docs/Campus_Cue_Demo.srt)

Blue captions show what the student asks. Green captions show how Campus Cue answers. Follow the lift route to HPC Lab, hear a step again, switch to the stairs and try a Hindi request with Hinglish directions.

For the recording, Kokoro generated the student’s voice in English and Hindi. We played the requests through a virtual microphone into the running app. Whisper small transcribed them and Piper spoke the replies. The video enlarges parts of the screen and shortens processing pauses.

## Try a voice conversation

1. Ask “Hey, how do I get to the HPC Lab?” and listen for the request for your starting room.
2. Say “I’m outside room M104.” Follow the highlighted first- and third-floor sections.
3. Ask “Could you repeat step two?” Then try “Can we take the stairs instead?”

The downloadable models are kept outside Git. No Sarvam key is needed for local Whisper transcription, Piper speech, text search or routing.

![The first-floor route from M104 to the lift in Campus Cue](docs/first-floor.png)

## 1. Run the project

**Phone access** — Open the standalone HTML in a regular browser or serve it over HTTPS. Mobile microphone support depends on the browser. For the optional online voice and conversation features, deploy the mobile Worker as described below. The Python server binds to the computer running it.

**Fast preview** — Open `CampusCue_MITS.html` with a desktop or mobile browser. The map, trained intent model, route planner and text interface are inside the HTML. Browser speech depends on device support, permissions and connectivity. Opening a preview inside another app can block scripts or the microphone. Use a regular browser window.

**Updating a previous install** — Stop the old server with Ctrl+C. Back up local CSV edits. Copy the new project files into the existing project folder to reuse its models and virtual environment. Run `Setup_Voice.bat` once for the new voices, then use `Start.bat`. Existing installations can still play Lessac and Priyamvada before the upgrade. No separate port patch is needed.

**Full local voice on Windows 11**

1. Extract the ZIP to a writable folder such as Documents. Use 64-bit Python 3.12 from [Python for Windows](https://www.python.org/downloads/windows/). Include the Python launcher.
2. Double-click `Setup_Voice.bat`. It creates a virtual environment, installs the packages and downloads approximately 760 MiB of verified model files. Allow extra disk space for the Python environment. Keep the terminal open. No API key or subscription is used.
3. If the browser does not open, copy the full URL printed after **CampusCue running at**. If port 8765 is busy, CampusCue picks a free port. Use the URL from the current launch each time. Look for **Whisper small** and **Piper** in the settings opened by the sliders beside **Voice**. The first request loads the models into memory.
4. Double-click `Start.bat` on later runs. Press Ctrl+C in the terminal to stop the server. The included server listens on the same computer only.
5. To run from a Windows terminal inside the extracted project folder, use the following commands.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe tools\download.py
.venv\Scripts\python.exe tools\build.py
.venv\Scripts\python.exe server.py --open
```

For Linux with Python 3.12, use `python3 -m venv .venv`, then `source .venv/bin/activate`. Run the last four commands above with `python` and forward slashes.

### Choose your voice and conversation mode

**Shubh from Sarvam** is the default for English, Hindi and Hinglish. CampusCue tries **Google US English (en-US)** if no Sarvam key is configured, a request times out, or audio fails to play. Google availability varies by browser. When needed, the English fallback sounds out Hindi using approximate Roman spelling. The next choices are installed local voices and other available browser voices. After a failure, CampusCue waits 30 seconds before retrying Sarvam so that successive steps can keep playing. Selecting Shubh again clears that wait.

With the app open, use the sliders beside **Voice**, choose a voice and select **Play a sample**. Adjust the speed between 0.75× and 1.25×. Try 0.90× for busy corridors. Change the language first because each language has its own voice menu.

| Launch | What is available |
| --- | --- |
| Standalone HTML | Map, classroom and teacher search, local conversational follow-ups and speech from available browser voices. |
| Hosted mobile Worker | Browser microphone and optional Sarvam speech and chat. No local model installation required. |
| `Start.bat` after voice setup | Local Whisper recognition. Google US English when available, followed by installed Piper voices. Choose a specific offline voice with the sliders. |
| `Start_Online.bat` | Optional Sarvam Bulbul v3 voice and Sarvam 105B Conversations for open-ended questions. The local guide handles known locations, steps and common dialogue first. |

Choose **Start with Speech** if prompted. Speech and LLM features use one key. Create a new key under **API Keys** and copy it immediately. To enable online mode, obtain your own key from the [Sarvam dashboard](https://indus.sarvam.ai/key-management). Close any old server, run `Start_Online.bat` and paste the key in the terminal. Input is hidden. The launcher also accepts the `SARVAM_API_KEY` environment variable. With no environment key, press Enter at the prompt to stay local. Keep the key out of HTML, CSV files and source control. The standalone page cannot use the online features by itself.

In online mode, spoken text goes to Sarvam when an online voice is selected. For questions the local guide cannot handle, the server sends the question, up to six recent messages, current location selections and the building directory to Sarvam. API use may incur charges. Select `Start.bat` to keep the Sarvam integration off. The microphone uses Whisper when installed. Browser fallback may rely on an external provider. Audio is AI-generated.

### Try a conversation

Ask each line separately. Type or tap the mic to start and tap again when finished. The app remembers recent turns for this tab. Reset clears the conversation.

| Student | What the app does |
| --- | --- |
| Where’s the men’s loo? | Identifies the men’s washroom and asks where you are if needed. |
| M104 | Chooses the first-floor washroom near Stair A. |
| What about the women’s one? | Changes the destination while keeping M104. |
| What’s nearby? | Lists mapped places near the last subject. |
| Which floor is HPC Lab on? | Answers from the directory. |
| Take me there. | Uses HPC Lab as the destination. |
| Can we take the stairs instead? | Switches to a route that avoids lifts. |

Common queries, greetings, lab lists, room details and follow-ups work without any API key. The local assistant is limited to supported topics. The optional language model can answer more broadly. Any new destination it proposes must match the directory and be confirmed. The routing algorithm remains local. Confirm any open-ended advice with campus staff.

## 2. Try a route

Tap the microphone, speak and tap it again to finish. Alternatively type into the same field and press Enter. Confirm the two selected locations on screen before walking. You can correct either one using the selectors.

| Try this | Expected result |
| --- | --- |
| “I’m standing in front of M104. Take me to HPC Lab.” | Start M104 on F1, destination HPC Lab on F3. Voice reads the whole route. |
| “Take me to CODE Lab from M204.” | The app understands the destination first. |
| “मैं एम एक सौ एक के सामने हूँ। मुझे कोड लैब जाना है।” | M101 to CODE Lab. Choose हिन्दी for Hindi speech. |
| “M104 ke saamne hoon, mujhe VC office jaana hai.” | M104 to VC office on F3. Hinglish keeps mixed expressions such as “Left turn lo aur lift tak seedha chalo” in both the display and speech. A pronunciation layer renders these sounds for Hindi voice engines. |
| “HPC Lab” when no start is selected | The app remembers the destination and asks where you are. Reply “M301”. |
| “Room 4” or “lab” | Choose from matching rooms. An unknown code such as M999 stays unresolved. |
| “CODE Lab to Namita Arya” | The walk uses the connection to the faculty wing. Check cabin nameplates inside. |
| Turn on Avoid stairs | Only lift links can change floors. |
| Turn on Avoid lifts | Only stair links can change floors. |
| Enable both filters | Same-floor walks work. The app explains a blocked change of floor. |

**Voice** starts on at the upper right below the main bar. Stop interrupts playback. Tap any direction to hear that step alone. Replay all starts at step one. You can also tap the mic during playback and say “repeat step two”, “दूसरा चरण दोहराओ”, “next”, “पीछे”, “phir se bolo” or “repeat all”. Turning Voice off silences directions while leaving voice input available. If the browser blocks automatic audio, tap Replay all.

On the map, select the starting doorway first and then the destination. Use the floor tabs and swipe sideways to explore. A filled start lets you choose the destination directly. The directory can set either endpoint. At a doorway or landing, face out into the corridor. At the main entrance, face into the building. The currently spoken instruction highlights a floor, without claiming you have arrived there.

## 3. Floor data and verification

| Floor | Teaching rooms and landmarks | Evidence |
| --- | --- | --- |
| G | M001–M005, M007 CIoT, entrance and lifts | Ground plan and entrance walkthrough. Route starts inside the doors. The user supplied eight faculty names for the shared wing next to M001 and M007. |
| F1 | M101–M105, lifts and faculty cabins | First-floor plan and a walk starting at the ground entrance. M104 has a paper lab sign. |
| F2 | M201–M205, lifts, Pro VC, CST head office and faculty cabins | Second-floor plan and stair arrival. |
| F3 | M301, M302, VC office, lifts, both washrooms, HPC Lab, CODE Lab and faculty wing | Walkthrough plus campus corrections. HPC is opposite stair B. CODE is to its right on the diagram and connects to the wing. |

The ground-floor map lists Dr. Abhishek Sharma, Dr. Dhananjay Bisen, Dr. Soumyajit Ghosh, Dr. Murli Manohar, Dr. Rupam Srivastava, Dr. Nookla Venu, Dr. Aftab Ahmed Ansari and Dr. Kaushal Pratap Sengar. Each name is individually searchable. All eight routes stop at a common wing entrance. Check the nameplate for the final door.

The lift landings beside B on all floors, third-floor women’s washroom next to the men’s, VC office, lab positions and CODE link use the campus corrections. A and B are project labels for the washroom-side and faculty-side stairs. The third-floor nameplates read as Mausam Chouksey, Pritha Singh Kushwah and Namita Arya. These three searches route to one shared wing entrance. Stacked labels group teachers by an approximate entrance. Their display order does not imply the order of individual doors. Unreadable names are left out. See `data/sources.csv` for plan and video references.

Before campus use, complete `data/survey.csv` on site. Check doorways, cabin names, the third-floor orientation, stair pairings, lift service, thresholds and access from outside. All weights are diagram estimates. The app has no live lift status. Avoid stairs excludes staircase links and cannot guarantee a wheelchair-accessible path. Check the current signs with building staff.

## 4. How it works

| Component | Implementation |
| --- | --- |
| Speech to text | `web/voice.js` captures up to 12 seconds. `server.py` runs multilingual OpenAI Whisper small locally using faster-whisper and CPU INT8. English and Hindi set language hints. Hinglish uses automatic detection. The prompt includes campus vocabulary. |
| Intent classifier | `tools/build.py` trains a multinomial Naive Bayes classifier from 145 short English, Hindi and Hinglish phrases. The seven classes cover route, locate, next, back, repeat, stop and help. |
| Conversation | `web/assistant.js` builds a character n-gram similarity model from 280 examples in `data/dialogue.csv`. It uses inverse document frequency to weight spelling features, then applies a confidence threshold and a margin. The controller tracks the start, destination, most recent place and clarification choices. |
| Location extraction | `web/engine.js` separates travel preferences, navigation commands, starting position and destination. It resolves room codes, spoken numbers, Devanagari digits, labs and teacher aliases against the directory. A clear match updates the planner. Ambiguous names and uncertain room prefixes require a selection. |
| Routing | Dijkstra searches 122 nodes and 127 undirected links after removing closed and avoided connections. A lift landing remains a valid meeting point even if the lift itself is excluded. |
| Voice output | Piper offers Ryan High and Lessac for English and Rohan and Priyamvada for Hindi or Hinglish. Playback caches up to 28 clips in tab memory. Each completed utterance triggers the next one. A stop or new request invalidates outstanding playback. The default tries Shubh and then Google US English before local speech. |
| Privacy | The local server keeps speech in memory without a recording log. Browser speech services may process audio or text online. Use typing with Voice off for a silent session. No camera permission is requested. |

The local agent uses the two text models and a directory parser. It needs no API key. Whisper and Piper use pretrained weights. To diagnose a failed request, read the transcript first. If a room code is wrong there, select the spoken language and say its digits separately, e.g. “M one zero four”. If the transcript is correct but the room is wrong, try the same sentence as text and check aliases or the parsing rules. Log anonymous failures in `data/pilot_log.csv`.

Walk costs follow the drawing. Each stair transition costs 175 relative units per floor and a lift transition costs 140. A shared entrance has a one-unit link to its additional names. These values model relative routing preference, without measured metres, queue times or live congestion. Replace them with campus measurements when available.

## 5. Retrain the model and update the CSV files

1. Open `data/intents.csv` as UTF-8. Add unique examples in the two existing columns, using exactly one of the seven intent labels. Prefer short phrases without room numbers. Never include student names or private recordings.
2. Reserve new phrases from different speakers for testing. The bundled examples in `tests/intent_examples.csv` were used for development. They are unsuitable for estimating real-world performance.
3. Run `python tools/build.py` or restart through `Start.bat`. This verifies map records, trains the intent classifier, writes `web/campus.js` and rebuilds the standalone HTML. Refresh the page.
4. Run the tests below. Compare classroom-code recognition, intent accuracy and end-to-end arrival separately. Whisper and Piper use pretrained weights. The training above only changes the intent classifier.

| Editable file | Role |
| --- | --- |
| data/places.csv | Public IDs, floor, Hindi name, category, pipe-separated aliases, label bounds, side and evidence. Keep IDs stable after printing. N and S mean top and bottom of the drawing. E marks the entry. C is the shared ground-floor cabin list at the end of the corridor. |
| data/nodes.csv | Graph coordinates. The corridor is at y=150. A public place also needs a matching node ID, floor and x. |
| data/paths.csv | Two-way edge endpoints, positive cost, kind, open flag and evidence. Set open to 0 for closures. Rebuild after editing. |
| data/dialogue.csv | Intent and example utterance for memory-based dialogue matching. Add representative paraphrases to existing categories and rerun the build. |
| data/context.csv | Non-interactive areas of the diagram. |
| data/sources.csv | Source plan and walkthrough observations. |
| data/survey.csv and data/pilot_log.csv | Blank fields for on-site validation and anonymous student trials. These files do not affect routing. |

For a lift outage, set `open` to 0 on the affected lift edges, for example `lift1,lift2`. To close the entire lift, disable all three vertical lift links. Leave the corridor links open if the landing is still reachable. Rebuild and test. The in-app Avoid lifts switch is an immediate alternative for one student.

## 6. Start links for phone cameras

The app reads the `from` parameter on opening. It has no built-in scanner or generator. A normal camera scan should open the hosted page with just the starting place selected. Reset restores that start. Ordinary old offline cards beginning with `campuscue:ai:` need replacement.

1. Test locally by appending `?from=m104` to the running address, for example `http://127.0.0.1:8765/?from=m104` if the actual port is 8765. Say “HPC Lab” or type it.
2. Put `CampusCue_MITS.html` at a campus-approved HTTPS address reachable from students’ phones. A laptop loopback address only works on that laptop. A static host uses browser speech. Shared Whisper and Piper would require a separately deployed speech service.
3. Replace the example URL in this command with the real page address. Run it in the project folder after voice setup.

```powershell
.venv\Scripts\python.exe tools\checkpoints.py https://your-college.example/CampusCue_MITS.html --out campus-cards.pdf
```

4. Each generated card encodes a link such as `https://your-college.example/CampusCue_MITS.html?from=code`. Test one with a phone camera before printing the set. The sample domain is only a placeholder. The owner-only phone link is for personal testing. For student use, set up appropriate campus access before printing cards.

### Mobile server source

The mobile folder contains the page and API handler. To rebuild a portable Worker module after a change, run `python mobile/build.py`. It rebuilds the page, embeds the room list and produces `mobile/index.mjs`. Its default export provides the HTTPS site and same-origin API. For an independent deployment, use a private Worker host and keep any server-managed `SARVAM_API_KEY` in its secret settings. Never include a personal key in code or a publicly shared endpoint. Per-tab keys are available when there is no server key.

## 7. Tests and troubleshooting

Run the following from the project directory. Node.js runs the JavaScript tests without an npm install.

```text
python tools/build.py
node tests/routes.js
node tests/conversation.js
node tests/voice.js
python mobile/build.py
node tests/mobile.mjs
node tests/evaluate.js
python tests/online.py
python tests/ports.py
```

For the optional browser suite, install Playwright with `python -m pip install playwright`, run `python -m playwright install chromium` and then `python tests/browser.py`. The suite simulates recognition and speech callbacks. For real local voices, start the app, then in another terminal run `.venv\Scripts\python.exe tests\speech.py PORT` using the numeric port printed by the launcher.

| Check | Result during development |
| --- | --- |
| Routing | All 21,316 ordered pairs and preference combinations agreed with an independent Floyd–Warshall calculation. This included 3,972 blocked cross-floor combinations. |
| Language | 20 full-route regression cases and 35 written intent examples passed. These development examples do not estimate real-world voice accuracy. |
| Browser | Chromium exercised playback, interruption, step replay, two-turn input, deep links, language switching and page widths from 320 to 1366 pixels. |
| Audio | Whisper correctly transcribed synthetic English “Where’s the men’s loo?” and “I am standing in front of M104. Take me to the men’s loo.” Some synthetic Hindi and Hinglish words were misheard. Voice preferences and acoustic quality need student trials. |
| Optional cloud API | Tests used simulated Sarvam responses. No live API key was used. |
| Start links | A test sheet contained 73 unique HTTPS start links. Test physical scans after hosting. |
| Launch | The port conflict and automatic port tests passed on Linux. The Windows batch files and physical phones still need local testing. |

If a port is occupied, open the exact address printed by the current launcher. To request a free port immediately use `python server.py --port 0 --open`. Check microphone access in the browser. If setup fails during a download, retry on a connection that can reach PyPI and Hugging Face. Verified model files are reused. If audio is unavailable, use text and the written directions.

## 8. Model and library references

- [OpenAI Whisper](https://github.com/openai/whisper) and [faster-whisper](https://github.com/SYSTRAN/faster-whisper). The downloader checks the [converted multilingual small model](https://huggingface.co/Systran/faster-whisper-small).
- [Piper](https://github.com/OHF-Voice/piper1-gpl), [Lessac voice](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium) and [Priyamvada voice](https://huggingface.co/rhasspy/piper-voices/tree/main/hi/hi_IN/priyamvada/medium). Check upstream model cards and licensing before redistribution. The model weights are downloaded during setup.
- [Ryan High](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ryan/high) and [Rohan Medium](https://huggingface.co/rhasspy/piper-voices/tree/main/hi/hi_IN/rohan/medium).
- [Sarvam speech API](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) and [chat API](https://docs.sarvam.ai/api/token-factory/chat-completions).
- ReportLab creates optional printable cards from the hosted page address.
