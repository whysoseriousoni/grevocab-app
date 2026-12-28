# GreVocab

A vocabulary app for GRE, IELTS+, business and managerial English. Your pile grows by one group of words every day.

- 1,609 entries: 1,109 GRE words, 250 business terms and 250 managerial terms
- A clear meaning and a full example sentence for each one
- Hear any word, flashcards, spelling practice and a pronunciation check
- Pictures and phonetic spellings, saved on the device after the first look-up

## Put it on GitHub (once)

1. On github.com, create a new **public** repository called `grevocab-app`. Do not add a README or licence there.
2. In this folder on your PC, run:
   ```
   git remote add origin https://github.com/whysoseriousoni/grevocab-app.git
   git push -u origin main
   ```
3. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
4. Open the **Actions** tab. If "Web app" failed because Pages was not on yet, open it and choose **Re-run all jobs**.

You then have:

- **Web app:** https://whysoseriousoni.github.io/grevocab-app/
- **iPhone app:** `GreVocab.ipa` on the repository's **Releases** page, rebuilt after every push. No Mac is needed.

## Install the .ipa from a Windows PC (free Apple ID)

1. Install **iTunes from apple.com**, not the Microsoft Store version, and [Sideloadly](https://sideloadly.io).
2. Connect the iPhone by cable and tap **Trust** on the phone.
3. Drag `GreVocab.ipa` into Sideloadly, enter your Apple ID and press **Start**.
4. On the iPhone, open **Settings > General > VPN & Device Management**, tap your Apple ID and choose **Trust**.
5. If the app asks for it, turn on **Settings > Privacy & Security > Developer Mode** and restart the phone.

With a free Apple ID the app stops opening after 7 days. Repeat step 3 with the same Apple ID, **without deleting the app**, and your progress stays. Sideloadly can also refresh it for you over Wi-Fi. You can have three sideloaded apps at a time. The app needs iOS 16 or later.

## Install the web app

Open the web address in **Safari**, then choose **Share > Add to Home Screen**. After the first visit the words, lessons and practice work offline. This version never expires.

| | iPhone app | Web app |
|---|---|---|
| Daily reminder | Yes | Through a calendar entry |
| Pronunciation check | Yes | Depends on the browser; may not work from the Home Screen |
| Pictures from Wikimedia saved offline | Yes | Yes |
| Needs a refresh every 7 days | Yes, with a free Apple ID | No |

Progress is kept separately in each. Move it with **Settings > Copy backup** and **Restore backup**.

## How the pile works

- Opening the app on a new day adds one group of 10, 20, 30 or 40 words. Days you miss do not pile up.
- Every earlier group stays in the pile, including words you know. **Shuffle** mixes words inside a day and never moves them to another day.
- A wrong answer goes to **Mistakes** and leaves after two right answers.
- Ten answers in a day keep the streak.

The pronunciation check compares what the phone's speech recognition heard with the word. It works on whole words and cannot score single sounds. Apple may process the recording on its servers.

## Change it

```
npm ci          # needs Node 24
npm run dev     # try it in a browser
npm test        # checks the word data and the spelling and pronunciation logic
```

`src/config.js` holds the lists and settings. Words are in `public/data/words.json`, one per line: `w` word, `m` meaning, `p` type, `x` examples, `t` list. Keep each `id` unchanged, because progress is stored against it. No server or API key is used.

## Sources

GRE words, similar words, extra dictionary meanings and picture links come from [gre-vocab](https://github.com/whysoseriousoni/gre-vocab). Pictures: Wikimedia Commons, with the author and licence shown under each one, then wordinfo.info. Phonetic spellings: Wiktionary through dictionaryapi.dev (CC BY-SA 3.0).
