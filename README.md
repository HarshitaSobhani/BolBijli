# Bol Bijli

Voice-first electricity bill payment for rural India. Speak in Hindi, Bhojpuri or Marathi. No typing. No menus.

## Run
```bash
docker compose up --build
```
Open http://localhost:3000 in **Chrome or Edge** and allow the microphone.

Without Docker:
```bash
node server.js
```

No secret keys. No env vars. Payments and SMS are mocked. Speech uses the browser's Web Speech API.

## Demo accounts
Say a name or the last 4 digits of the consumer number.

| Name | Last 4 | Spoken PIN |
|---|---|---|
| Ramesh Yadav | 0981 | 1234 |
| Sunita Devi | 1245 | 4321 |
| Ganpat Patil | 8567 | 2580 |
| Lakshmi Bai | 8310 | 1357 |
| Arjun Mahto | 7702 | 9876 |

## Flow
1. Tap the mic. Assistant greets and asks for a name or number.
2. It reads the account back. User confirms.
3. It reads the amount and due date. User says "haan, bharo".
4. User picks UPI on a family phone, or a spoken PIN.
5. Assistant confirms, reads the receipt number, shows a mock SMS, offers a reminder.

## Noise, accents, mixed languages
- Low confidence or empty text: "Awaaz saaf nahi aayi." After 2 failures it slows down and asks only yes/no.
- 8 seconds of silence: asks once more, then ends politely.
- Fuzzy name matching (Levenshtein) tolerates mis-heard spellings.
- Spoken digits in Hindi, Marathi, English or Devanagari numerals.
- Language auto-switches per utterance (Marathi and Bhojpuri markers). Hinglish yes/no words work.
- Nothing is charged without an explicit yes. "Nahi", "ruko", "thamba" cancel at any step.
- The PIN is never read back.

## No microphone?
Open `http://localhost:3000/?debug=1` and type utterances into the demo box.

## Test
`POST /api/lookup`, `/api/pay`, `/api/reminder`, `/api/reset`. Mock data lives in `accounts.json`.
