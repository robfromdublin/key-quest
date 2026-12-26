# Key Quest

A browser app for learning to play keyboard, on Android and iPad. It listens through the microphone to tell whether the right note was played.

## Status

Step 1 of 4: the microphone test page.

1. **Mic test:** shows the note it hears, and scores a 12-note check
2. **Core player:** notation, note names, moving highlight, "wait for me" mode, five tunes
3. **Progress:** a profile on each device, stars and unlocks, backup export
4. **Your own songs:** MusicXML import and a simple note editor

## Decisions

- One note at a time for now. Chords come later.
- The app never plays sound while it is listening, or it would hear itself.
- Player profiles and progress are saved only on the device being used. No server or login.
- The code ships with one made-up profile, "Test Player". Real profiles never go in this repo.

## Run it

There is no build step. Browsers only allow the microphone over HTTPS or on localhost:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Test it

Needs Node 20 or later:

    npm test

## Files

- `index.html`: the mic test page
- `js/pitch.js`: note detection
- `test/pitch.test.mjs`: tests using generated keyboard sounds
