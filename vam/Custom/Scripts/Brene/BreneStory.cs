// Brene for Virt-a-Mate: Little Shepersville, the VaM side. Brenai's server is every character's mind and keeps the story
// (day, time, turning points, the book and its deadline); VaM is the town and the bodies. Everything goes through the relay's /story/*.
//   Story panel    your name, day, date, time, place, the book (chapter, words, finished, missed, deadline), inspiration (five
//                  small bars, 0 to 9), who is where, what is next, and the last things you noticed (also a small toast). Start new
//                  year (your name in a box), Rest (Next, Sleep, Skip: a small card says what happened), Margo's selfies.
//   Texts          the state's inbox (the last 12 texts) goes into each contact's thread once, unread from read:false.
//   Ending         when the year is over (on false, ending), a card in the middle (on the board in VR): title, text, the book.
//                  Close, or Start new year. No turning points open then.
//                  The ten places: Go moves you in the story (Brenai), then loads that place's VaM scene; Set picks the scene.
//   Turning point  when Brenai has a question waiting (2 to 4 answers), a card opens in the middle (on the board in VR). The answer
//                  goes by its id; the lines that follow play in order, each in the speaker's texts, voice and face.
//   Margo's call   on the Phone (BrenePhone.cs): her call faces, changing with what she does in her replies; her voice like a phone call.
//   The laptop     the cabin laptop. Write: pick a beat, then a rhythm round (Stop when the marker is in the zone, 5 presses), sent
//                  to Brenai for words; a finished chapter can bring a selfie from Margo. The free notebook (title, text, Save on
//                  this PC, Tell Margo) stays as it was.
// Part of BreneMain.
using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.Networking;
using SimpleJSON;

namespace Brene
{
    public partial class BreneMain
    {
        // Brenai's place ids, and the names shown here (spa and boutique are one building, two places)
        static readonly string[] PLACE_IDS = { "cabin", "pizza", "boutique", "spa", "street", "library", "flat", "lodge", "trail", "lake" };
        static readonly string[] PLACE_NAMES = { "Rental cabin", "Peak Pizza", "Casa Belinda boutique", "Casa Belinda spa", "Main Street", "Library", "Wizra's flat", "Lodge", "Trail", "Lake" };
        static readonly string[] BEATS = { "clue", "chase", "confession", "twist", "quiet" };
        // the inspiration each beat uses first (Brenai's BEATS), and the five kinds in the order shown
        static readonly string[] BEAT_MUSE = { "mystery", "drama", "heart", "dread", "wit" };
        static readonly string[] MUSES = { "mystery", "heart", "wit", "drama", "dread" };
        static string PlaceName(string id) { int i = Array.IndexOf(PLACE_IDS, id); return i >= 0 ? PLACE_NAMES[i] : Nice(id ?? ""); }
        static string Str(JSONNode j, string k) { return j != null && j[k] != null ? j[k].Value : ""; }
        static bool Flag(JSONNode j, string k) { return j != null && j[k] != null && j[k].AsBool; }

        Panel pStory, pChoice, pLaptop, pCard, pWrite; Flow pickFlow; string storyPlace = "", pickFor = "", shownChoice = "", choiceWho = "";
        Text storyLine, choiceText, laptopCount, laptopNote, cardText, writeNote, writeCount; RectTransform storyPlaces, choiceAnswers;
        InputField laptopTitle, laptopText, startName; JSONNode storyState, margoInfo; float nextStory; bool storyBusy; int faceAsk;
        readonly Dictionary<string, Texture2D> pics = new Dictionary<string, Texture2D>();
        // the small card (rest summary, a selfie, a plain message) and Margo's selfies in it
        RawImage cardPic; RectTransform cardPicRt, cardTextRt; Button cardAct, cardPrev, cardNext; Action cardDo; JSONArray selfieList; int selfieAt, cardAsk;
        // the rhythm round on the laptop
        RectTransform writeZone, writeMarker; string writeBeat = ""; bool writeOn, writeSending;
        float writePos, writeDir = 1, writeSpeed, writeZoneAt, writeLast, writeTotal; int writePresses;
        readonly System.Random rng = new System.Random();
        // inspiration on the Write panel, the ending card, the notices and the inbox texts already in the threads
        Text writeInsp, endText, storyNotice, noticeText; readonly Button[] beatBtn = new Button[5]; Panel pEnd, pNotice;
        string shownEnding = ""; JSONNode lastEnding; float noticeUntil; readonly List<string> notices = new List<string>();
        readonly List<string> inboxSeen = new List<string>();

        void BuildStory(Transform root)
        {
            Add("story", "Story", () => Show(pStory), null);
            Add("laptop", "Laptop", OpenLaptop, null);
            Add("margo", "Call Margo", CallMargo, null);
            MakeButton("story", pDock);

            // the story panel: where and when, the book, rest, a new year, and the places (scrolls)
            pStory = new Panel(root, "story", "Little Shepersville", new Vector2(700, -40), new Vector2(560, 680), false);
            var area = Ui.Rect("Scroll", pStory.Body); Ui.Fill(area, 0, 0, 0, 0);
            var sc = Scroll(area).content;
            var v = sc.gameObject.AddComponent<VerticalLayoutGroup>(); v.spacing = 8; v.childControlHeight = true; v.childControlWidth = true; v.childForceExpandHeight = false; v.padding = new RectOffset(0, 8, 0, 8);
            var sl = Ui.Rect("Line", sc); sl.gameObject.AddComponent<LayoutElement>().minHeight = 330;
            storyLine = Ui.Label(sl, "", 19, Role.Text, TextAnchor.UpperLeft); storyLine.supportRichText = true;
            storyNotice = Flow.Say(sc, ""); storyNotice.supportRichText = true; storyNotice.fontSize = 17;
            var tools = Flow.Grid(sc, new Vector2(124, 52));
            Ui.Button(tools, "Laptop", OpenLaptop); Ui.Button(tools, "Call Margo", CallMargo); Ui.Button(tools, "Talk to...", () => { NextWho(); OpenTexts(talkTo); }); Ui.Button(tools, "Selfies", OpenSelfies);
            Ui.Button(tools, "The end", () => { if (lastEnding != null) ShowEnding(lastEnding); else Card("The year is not over yet.", null, null); });
            Flow.Say(sc, "Rest: Next = next part of the day. Sleep = next morning. Skip = to the next planned scene.");
            var rest = Flow.Grid(sc, new Vector2(170, 52));
            Ui.Button(rest, "Next", () => Rest("next")); Ui.Button(rest, "Sleep", () => Rest("sleep")); Ui.Button(rest, "Skip", () => Rest("skip"));
            var sr = Ui.Rect("Start", sc); sr.gameObject.AddComponent<LayoutElement>().minHeight = 52;
            var sn = Ui.Rect("Name", sr); Ui.Span(sn, 0, 0.56f); startName = Field(sn, "Your name", 20, false);
            var sb = Ui.Rect("Go", sr); Ui.Span(sb, 0.58f, 1); Ui.Stretch(Ui.Button(sb, "Start new year", () => StartYear(false)));
            Flow.Say(sc, "Places: Go takes you there in the story and loads its scene. Set picks which VaM scene is that place.");
            storyPlaces = Ui.Rect("Places", sc); var pv = storyPlaces.gameObject.AddComponent<VerticalLayoutGroup>(); pv.spacing = 4; pv.childControlHeight = true; pv.childControlWidth = true; pv.childForceExpandHeight = false;
            pStory.Root.gameObject.SetActive(false);

            // the scene picker for a place (one step of the flow panel)
            pickFlow = new Flow(root, "pickscene", "Pick a scene", new Vector2(420, -60));
            pickFlow.Steps.Add(new FlowStep("Scene", "Tap the scene for this place.", c => FlowTiles(pickFlow.Note, c, "scene", (path, name) =>
            {
                StartCoroutine(Json("POST", "/story/places", Obj("place", pickFor, "scene", path), (j, e) => { pickFlow.Note(e ?? (PlaceName(pickFor) + " is now " + name)); RefreshPlaces(); }));
            })));
            pickFlow.Build();

            // a turning point: the question and its answers, in the middle
            pChoice = new Panel(root, "choice", "A choice", new Vector2(0, 0), new Vector2(620, 420), false); pChoice.CanHide = false;
            var cv = pChoice.Body.gameObject.AddComponent<VerticalLayoutGroup>(); cv.spacing = 10; cv.childControlHeight = true; cv.childControlWidth = true; cv.childForceExpandHeight = false;
            var ct = Ui.Rect("Q", pChoice.Body); ct.gameObject.AddComponent<LayoutElement>().minHeight = 110;
            choiceText = Ui.Label(ct, "", 26, Role.Text, TextAnchor.MiddleCenter); choiceText.fontStyle = FontStyle.Bold;
            choiceAnswers = Ui.Rect("Answers", pChoice.Body); var av = choiceAnswers.gameObject.AddComponent<VerticalLayoutGroup>(); av.spacing = 8; av.childControlHeight = true; av.childControlWidth = true; av.childForceExpandHeight = false;
            pChoice.Root.gameObject.SetActive(false);

            // the small card: a summary, a message or a selfie
            pCard = new Panel(root, "storycard", "Little Shepersville", new Vector2(0, 0), new Vector2(560, 560), false);
            cardPicRt = Ui.Rect("Pic", pCard.Body); Ui.Fill(cardPicRt, 0, 0, 0, 200); Ui.Box(cardPicRt, Role.Field);
            var cpi = Ui.Rect("Img", cardPicRt); Ui.Fill(cpi, 4, 4, 4, 4); cardPic = cpi.gameObject.AddComponent<RawImage>(); cardPic.color = new Color(1, 1, 1, 0); cardPic.raycastTarget = false;
            cardTextRt = Ui.Rect("Text", pCard.Body);
            cardText = Ui.Label(cardTextRt, "", 20, Role.Text, TextAnchor.UpperLeft); cardText.supportRichText = true;
            var cb = Ui.Rect("Buttons", pCard.Body); Ui.Bottom(cb, 52, 0);
            var cg = cb.gameObject.AddComponent<GridLayoutGroup>(); cg.cellSize = new Vector2(128, 52); cg.spacing = new Vector2(8, 0);
            cardAct = Ui.Button(cb, "OK", () => { var a = cardDo; pCard.Root.gameObject.SetActive(false); if (a != null) a(); }); Ui.SetOn(cardAct, true);
            cardPrev = Ui.Button(cb, "< Prev", () => { if (selfieList != null && selfieAt > 0) { selfieAt--; ShowSelfie(); } });
            cardNext = Ui.Button(cb, "Next >", () => { if (selfieList != null && selfieAt + 1 < selfieList.Count) { selfieAt++; ShowSelfie(); } });
            Ui.Button(cb, "Close", () => pCard.Root.gameObject.SetActive(false));
            NoCardPic();
            pCard.Root.gameObject.SetActive(false);

            // the ending: the year is over (title, text, the book), in the middle
            pEnd = new Panel(root, "storyend", "The end of the year", new Vector2(0, 0), new Vector2(620, 560), false);
            var ea = Ui.Rect("Scroll", pEnd.Body); Ui.Fill(ea, 0, 0, 0, 60);
            var esc = Scroll(ea).content;
            var ev = esc.gameObject.AddComponent<VerticalLayoutGroup>(); ev.childControlHeight = true; ev.childControlWidth = true; ev.childForceExpandHeight = false; ev.padding = new RectOffset(4, 10, 4, 8);
            endText = Ui.Label(esc, "", 20, Role.Text, TextAnchor.UpperLeft); endText.supportRichText = true; endText.verticalOverflow = VerticalWrapMode.Overflow;
            endText.gameObject.AddComponent<LayoutElement>();
            var eb = Ui.Rect("Buttons", pEnd.Body); Ui.Bottom(eb, 52, 0);
            var ec = Ui.Rect("Close", eb); Ui.Span(ec, 0, 0.39f); Ui.Stretch(Ui.Button(ec, "Close", () => pEnd.Root.gameObject.SetActive(false)));
            var en = Ui.Rect("New", eb); Ui.Span(en, 0.41f, 1); var enb = Ui.Button(en, "Start new year", NewYearFromEnd); Ui.Stretch(enb); Ui.SetOn(enb, true);
            pEnd.Root.gameObject.SetActive(false);

            // a small notice (something you noticed), at the top for a few seconds
            pNotice = new Panel(root, "notice", "You notice", new Vector2(0, 0), new Vector2(520, 150), false);
            var nt = Ui.Rect("Text", pNotice.Body); Ui.Fill(nt, 0, 0, 0, 0);
            noticeText = Ui.Label(nt, "", 19, Role.Text, TextAnchor.MiddleLeft); noticeText.supportRichText = true;
            pNotice.Root.gameObject.SetActive(false);

            // the cabin laptop
            pLaptop = new Panel(root, "laptop", "Cabin laptop", new Vector2(380, -40), new Vector2(760, 640), false);
            var tr = Ui.Rect("Title", pLaptop.Body); Ui.Top(tr, 46, 0);
            laptopTitle = Field(tr, "Chapter title", 22, false);
            var tx = Ui.Rect("Text", pLaptop.Body); Ui.Fill(tx, 0, 54, 0, 96);
            laptopText = Field(tx, "Write here...", 20, true);
            laptopText.onValueChanged.AddListener(s => Count());
            var nr = Ui.Rect("Note", pLaptop.Body); Ui.Bottom(nr, 30, 60);
            laptopCount = Ui.Label(nr, "0 words", 17, Role.Dim, TextAnchor.MiddleLeft);
            var lb = Ui.Rect("Buttons", pLaptop.Body); Ui.Bottom(lb, 54, 0);
            var lg = lb.gameObject.AddComponent<GridLayoutGroup>(); lg.cellSize = new Vector2(176, 54); lg.spacing = new Vector2(8, 0);
            Ui.SetOn(Ui.Button(lb, "Write", OpenWrite), true); Ui.Button(lb, "Save", SaveWriting); Ui.Button(lb, "Tell Margo", TellMargo); Ui.Button(lb, "Close", () => pLaptop.Root.gameObject.SetActive(false));
            laptopNote = laptopCount;
            pLaptop.Root.gameObject.SetActive(false);

            // Write: a beat, then the rhythm round (no typing, so it works in VR with the pointer)
            pWrite = new Panel(root, "write", "Write", new Vector2(420, -60), new Vector2(640, 510), false);
            var wn = Ui.Rect("Note", pWrite.Body); Ui.Top(wn, 76, 0);
            writeNote = Ui.Label(wn, "", 19, Role.Text, TextAnchor.UpperLeft); writeNote.supportRichText = true;
            var wb = Ui.Rect("Beats", pWrite.Body); Ui.Top(wb, 52, 80);
            var wg = wb.gameObject.AddComponent<GridLayoutGroup>(); wg.cellSize = new Vector2(116, 52); wg.spacing = new Vector2(6, 0);
            for (int i = 0; i < BEATS.Length; i++) { var beat = BEATS[i]; beatBtn[i] = Ui.Button(wb, Nice(beat), () => PickBeat(beat)); }
            var track = Ui.Rect("Track", pWrite.Body); Ui.Top(track, 56, 146); Ui.Box(track, Role.Field);
            writeZone = Ui.Rect("Zone", track); Ui.Box(writeZone, Role.Accent);
            writeMarker = Ui.Rect("Marker", track); Ui.Box(writeMarker, Role.Text);
            SetX(writeZone, 0.5f, 0.06f); SetX(writeMarker, 0f, 0.012f);
            var wc = Ui.Rect("Count", pWrite.Body); Ui.Top(wc, 34, 208);
            writeCount = Ui.Label(wc, "", 19, Role.Dim, TextAnchor.MiddleCenter);
            var ws = Ui.Rect("Stop", pWrite.Body); Ui.Top(ws, 70, 248); var wsb = Ui.Button(ws, "Stop", WriteStop); Ui.Stretch(wsb); Ui.SetOn(wsb, true);
            wsb.GetComponentInChildren<Text>().fontSize = 30;
            var wi = Ui.Rect("Inspiration", pWrite.Body); Ui.Top(wi, 52, 324);
            writeInsp = Ui.Label(wi, "", 16, Role.Dim, TextAnchor.UpperLeft); writeInsp.supportRichText = true;
            var wr = Ui.Rect("Buttons", pWrite.Body); Ui.Bottom(wr, 52, 0);
            var wl = Ui.Rect("Selfies", wr); Ui.Span(wl, 0, 0.49f); Ui.Stretch(Ui.Button(wl, "Selfies", OpenSelfies));
            var wx = Ui.Rect("Close", wr); Ui.Span(wx, 0.51f, 1); Ui.Stretch(Ui.Button(wx, "Close", () => { writeOn = false; pWrite.Root.gameObject.SetActive(false); }));
            pWrite.Root.gameObject.SetActive(false);
            RefreshPlaces();
        }

        InputField Field(RectTransform rt, string hint, int size, bool multi)
        {
            Ui.Box(rt, Role.Field); var f = rt.gameObject.AddComponent<InputField>();
            var ph = Ui.Label(rt, hint, size, Role.Dim, multi ? TextAnchor.UpperLeft : TextAnchor.MiddleLeft); ph.fontStyle = FontStyle.Italic;
            var t = Ui.Label(rt, "", size, Role.Text, multi ? TextAnchor.UpperLeft : TextAnchor.MiddleLeft); t.supportRichText = false; t.raycastTarget = true;
            if (multi) { ((RectTransform)t.transform).offsetMin = new Vector2(10, 8); ((RectTransform)t.transform).offsetMax = new Vector2(-10, -8); ((RectTransform)ph.transform).offsetMax = new Vector2(-10, -8); }
            f.textComponent = t; f.placeholder = ph; f.lineType = multi ? InputField.LineType.MultiLineNewline : InputField.LineType.SingleLine;
            return f;
        }
        void Show(Panel p) { p.Root.gameObject.SetActive(true); p.Root.SetAsLastSibling(); }
        // in the middle of the screen (or the board), above everything
        void Middle(Panel p)
        {
            var size = vr ? BoardSize() : new Vector2(Screen.width / uiSize.val, Screen.height / uiSize.val);
            p.Root.anchoredPosition = new Vector2((size.x - p.Root.sizeDelta.x) / 2, -(size.y - p.Root.sizeDelta.y) / 2);
            Show(p);
        }

        // ---- talking to the relay ----
        static JSONClass Obj(params string[] kv) { var j = new JSONClass(); for (int i = 0; i + 1 < kv.Length; i += 2) j[kv[i]] = kv[i + 1]; return j; }
        // a story question to the relay (the shared request in BreneLink, 15 seconds at most); done(answer, error)
        IEnumerator Json(string method, string path, JSONNode body, Action<JSONNode, string> done) { return link.Json(method, path, body, 15, done); }
        // a story picture, kept once fetched (a handful of call faces and selfies); done is only run when there is a picture
        void Picture(string rel, Action<Texture2D> done)
        {
            Texture2D t; if (pics.TryGetValue(rel, out t) && t != null) { done(t); return; }
            StartCoroutine(link.Picture("/story/media?p=" + UnityWebRequest.EscapeURL(rel), (Texture2D tex) => { if (tex == null) return; pics[rel] = tex; done(tex); }));
        }

        // ---- every couple of seconds: the story's state, and a turning point if one is waiting ----
        void TickStory()
        {
            TickWrite();
            if (pNotice != null && noticeUntil > 0 && Time.realtimeSinceStartup > noticeUntil) { noticeUntil = 0; pNotice.Root.gameObject.SetActive(false); }
            if (pStory == null || storyBusy || !link.Connected || Time.realtimeSinceStartup < nextStory) return;
            nextStory = Time.realtimeSinceStartup + 2f; storyBusy = true;
            StartCoroutine(Json("GET", "/story/state", null, (j, e) =>
            {
                storyBusy = false; if (j == null) return;
                PhoneEvents(j, true);   // a call coming in, unread texts
                ApplyState(j);
            }));
        }

        // the story panel from a state (the poll, or the state that comes back from go, rest, start and choose)
        void ApplyState(JSONNode j)
        {
            if (j == null || j["place"] == null || storyLine == null) return;
            storyState = j; storyPlace = j["place"].Value;
            var sb = new System.Text.StringBuilder();
            bool live = j["live"] == null || j["live"].AsBool;
            var end = j["ending"];
            bool ended = live && end != null && (Str(end, "id") != "" || Str(end, "title") != "");
            if (live && Str(j, "name") != "" && startName != null && startName.text == "") startName.text = Str(j, "name");
            if (live) MergeInbox(j);
            if (!ended && live) shownEnding = "";
            if (ended)
            {
                sb.Append("<b>The year is over.</b>");
                if (Str(end, "title") != "") sb.Append("\nEnding: <b>" + Esc(Str(end, "title")) + "</b>");
                sb.Append("\nPress The end to read it again, or Start new year.");
                Insp(sb, j["inspiration"]);
            }
            else if (live && j["on"] != null && j["on"].Value == "false") sb.Append("<color=#ffb070>No story yet. Type your name and press Start new year.</color>");
            else if (live)
            {
                if (Str(j, "name") != "") sb.Append("<b>" + Esc(Str(j, "name")) + "</b>, ");
                sb.Append("<b>Day " + Str(j, "day") + "</b>");
                if (Str(j, "date") != "") sb.Append(", " + Str(j, "date"));
                if (Str(j, "time") != "") sb.Append(", " + Str(j, "time"));
                if (Str(j, "season") != "") sb.Append(" (" + Str(j, "season") + ")");
                if (storyPlace != "") sb.Append("\nAt <b>" + PlaceName(storyPlace) + "</b>");
                var bk = j["book"];
                if (bk != null && bk["chapter"] != null)
                {
                    sb.Append("\nBook: chapter " + Str(bk, "chapter") + ", " + Str(bk, "words") + " of " + Str(bk, "chapterWords") + " words");
                    var done = new List<string>();
                    if (Str(bk, "finished") != "") done.Add(Str(bk, "finished") + (Str(bk, "finished") == "1" ? " chapter finished" : " chapters finished"));
                    if (Str(bk, "total") != "") done.Add(Str(bk, "total") + " words in all");
                    if (Str(bk, "missed") != "" && Str(bk, "missed") != "0") done.Add("<color=#ff8a8a>" + Str(bk, "missed") + " deadline" + (Str(bk, "missed") == "1" ? "" : "s") + " missed</color>");
                    if (done.Count > 0) sb.Append("\n" + string.Join(", ", done.ToArray()));
                    var dl = bk["deadline"];
                    if (dl != null && dl["day"] != null) sb.Append("\nDeadline: " + (Str(dl, "chapters") != "" ? Str(dl, "chapters") + " chapters by " : "") + (Str(dl, "date") != "" ? Esc(Str(dl, "date")) + " (day " + Str(dl, "day") + ")" : "day " + Str(dl, "day")));
                }
                var people = ""; var cast = j["cast"];
                if (cast != null) foreach (var w in CAST)
                {
                    var c = cast[w]; if (c == null || c["where"] == null) continue;
                    people += (people == "" ? "" : "   ") + Nice(w) + ": " + (Flag(c, "here") ? "here" : PlaceName(Str(c, "where"))) + (Str(c, "mood") != "" ? ", " + Str(c, "mood") : "");
                }
                if (people != "") sb.Append("\n" + people);
                if (Str(j, "next") != "") sb.Append("\nNext: " + Esc(Str(j, "next")));
                Insp(sb, j["inspiration"]);
            }
            else
            {
                sb.Append("<color=#ffb070>" + (Str(j, "note") != "" ? Esc(Str(j, "note")) : "The story is not running yet") + "</color>");
                if (storyPlace != "") sb.Append("\nYou are at <b>" + PlaceName(storyPlace) + "</b>");
            }
            storyLine.text = sb.ToString();
            WriteInsp(j["inspiration"]);
            if (ended)
            {
                // the year is over: no turning point any more, and the ending card once
                lastEnding = end; if (pChoice != null) pChoice.Root.gameObject.SetActive(false);
                var eid = Str(end, "id") + "|" + Str(end, "title");
                if (eid != shownEnding) { shownEnding = eid; ShowEnding(end); }
                return;
            }
            var pend = j["pending"];
            if (pend != null && pend["id"] != null && pend["id"].Value != "" && pend["id"].Value != shownChoice) ShowChoice(pend);
        }

        // inspiration as five small bars (0 to 9) in the story panel
        static void Insp(System.Text.StringBuilder sb, JSONNode insp)
        {
            if (insp == null || insp["mystery"] == null) return;
            sb.Append("\nInspiration:");
            for (int i = 0; i < MUSES.Length; i++)
            {
                int n = Mathf.Clamp(insp[MUSES[i]].AsInt, 0, 9);
                sb.Append((i == 3 ? "\n" : "  ") + Nice(MUSES[i]) + " <color=#ffd070>" + new string('|', n) + "</color>");
                if (n < 9) sb.Append("<color=#5a5a5a>" + new string('|', 9 - n) + "</color>");
                sb.Append(" " + n);
            }
        }
        // the Write panel: each beat with the inspiration it uses first, and all five
        void WriteInsp(JSONNode insp)
        {
            if (writeInsp == null) return;
            if (insp == null || insp["mystery"] == null) { writeInsp.text = ""; return; }
            var parts = new List<string>();
            for (int i = 0; i < MUSES.Length; i++) parts.Add(Nice(MUSES[i]) + " " + Mathf.Clamp(insp[MUSES[i]].AsInt, 0, 9));
            writeInsp.text = "Inspiration: " + string.Join(", ", parts.ToArray()) + "\nA beat uses its own first: clue mystery, chase drama, confession heart, twist dread, quiet wit.";
            for (int i = 0; i < BEATS.Length; i++) if (beatBtn[i] != null) Ui.SetText(beatBtn[i], Nice(BEATS[i]) + " " + Mathf.Clamp(insp[BEAT_MUSE[i]].AsInt, 0, 9));
        }
        // the state's inbox (the last 12 texts) into each thread, once each; unread from read:false when the state has no unread{}
        void MergeInbox(JSONNode j)
        {
            var box = j["inbox"] != null ? j["inbox"].AsArray : null; if (box == null) return;
            var fresh = new int[CAST.Length];
            for (int i = 0; i < box.Count; i++)
            {
                var t = box[i]; var who = Str(t, "who"); int k = Array.IndexOf(CAST, who); if (k < 0) continue;
                if (!Flag(t, "read")) fresh[k]++;
                var text = Str(t, "text"); if (!TextNew(who, text)) continue;
                LineTo(who, "<b>" + Nice(who) + ":</b> " + Spoken(text) + (Str(t, "date") != "" ? "  <color=#8a8a8a>" + Esc(Str(t, "date")) + "</color>" : ""));
            }
            if (j["unread"] == null)
                for (int k = 0; k < CAST.Length; k++) { unreadState[k] = fresh[k]; if (unreadCleared[k] > unreadState[k]) unreadCleared[k] = unreadState[k]; }
            RefreshContacts();
        }
        // true the first time a text is seen (from the inbox or an event), so no thread gets it twice
        bool TextNew(string who, string text)
        {
            var key = who + "|" + text;
            if (inboxSeen.Contains(key)) return false;
            inboxSeen.Add(key); if (inboxSeen.Count > 300) inboxSeen.RemoveAt(0);
            return true;
        }
        // a small thing you noticed: a line in the story panel (the last three) and a toast at the top for a few seconds
        void Notice(string text)
        {
            if (string.IsNullOrEmpty(text)) return;
            notices.Add(text); while (notices.Count > 3) notices.RemoveAt(0);
            if (storyNotice != null)
            {
                var sb = new System.Text.StringBuilder();
                for (int i = 0; i < notices.Count; i++) sb.Append((i == 0 ? "" : "\n") + "<i>You notice: " + Esc(notices[i]) + "</i>");
                storyNotice.text = sb.ToString();
                var le = storyNotice.transform.parent.GetComponent<LayoutElement>(); if (le != null) le.minHeight = 26 * notices.Count + 8;
            }
            if (pNotice == null) return;
            noticeText.text = "<i>" + Esc(text) + "</i>";
            var size = vr ? BoardSize() : new Vector2(Screen.width / uiSize.val, Screen.height / uiSize.val);
            pNotice.Root.anchoredPosition = new Vector2((size.x - pNotice.Root.sizeDelta.x) / 2, -40);
            Show(pNotice); noticeUntil = Time.realtimeSinceStartup + 6f;
        }
        // the ending card: title, text, and what became of the book
        void ShowEnding(JSONNode end)
        {
            if (pEnd == null || end == null) return;
            var sb = new System.Text.StringBuilder();
            sb.Append("<size=28><b>" + Esc(Str(end, "title")) + "</b></size>");
            if (Str(end, "text") != "") sb.Append("\n\n" + Esc(Str(end, "text")));
            var bk = end["book"];
            if (bk != null && (bk["chapters"] != null || bk["words"] != null || bk["finished"] != null))
            {
                sb.Append("\n\n<b>The book</b>");
                if (bk["finished"] != null) sb.Append("\n" + (Flag(bk, "finished") ? "Finished." : "Not finished."));
                if (Str(bk, "chapters") != "") sb.Append("\n" + Str(bk, "chapters") + (Str(bk, "chapters") == "1" ? " chapter" : " chapters"));
                if (Str(bk, "words") != "") sb.Append("\n" + Str(bk, "words") + " words");
                var mood = bk["mood"] != null ? bk["mood"].AsArray : null;
                if (mood != null && mood.Count > 0)
                {
                    var ms = new List<string>(); for (int i = 0; i < mood.Count; i++) if (mood[i].Value != "") ms.Add(mood[i].Value);
                    if (ms.Count > 0) sb.Append("\nMostly " + string.Join(" and ", ms.ToArray()));
                }
            }
            endText.text = sb.ToString();
            Middle(pEnd);
        }
        void NewYearFromEnd()
        {
            if (startName != null && startName.text.Trim() == "" && storyState != null) startName.text = Str(storyState, "name");
            pEnd.Root.gameObject.SetActive(false);
            if (startName == null || startName.text.Trim() == "") { Show(pStory); Card("Type your name in the box first, then press Start new year.", null, null); return; }
            StartYear(false);
        }

        void ShowChoice(JSONNode pend)
        {
            shownChoice = pend["id"].Value; choiceWho = Str(pend, "who");
            choiceText.text = (Array.IndexOf(CAST, choiceWho) >= 0 ? Nice(choiceWho) + ": " : "") + Str(pend, "question");
            for (int i = choiceAnswers.childCount - 1; i >= 0; i--) Destroy(choiceAnswers.GetChild(i).gameObject);
            var ans = pend["answers"] != null ? pend["answers"].AsArray : null; if (ans == null) return;
            for (int i = 0; i < ans.Count && i < 4; i++)
            {
                var a = ans[i];
                string aid = a["id"] != null && a["id"].Value != "" ? a["id"].Value : i.ToString();
                string label = a["text"] != null ? a["text"].Value : a.Value;
                Flow.Wide(choiceAnswers, label, () => Choose(aid, label), i == 0);
            }
            Middle(pChoice);
        }
        // the answer goes by its id; the lines that follow play in order
        void Choose(string aid, string label)
        {
            var who = Array.IndexOf(CAST, choiceWho) >= 0 ? choiceWho : talkTo;
            var body = new JSONClass(); body["id"] = shownChoice; body["answer"] = aid; body["voice"].AsBool = voiceOn.val;
            StartCoroutine(Json("POST", "/story/choose", body, (j, e) =>
            {
                PhoneEvents(j, false);
                if (e != null)
                {
                    LineTo(who, "<color=#ff8a8a>" + Esc(e) + "</color>");
                    if (e.Contains("not waiting")) pChoice.Root.gameObject.SetActive(false);
                    return;
                }
                LineTo(who, "<i>You chose: " + Esc(label) + "</i>"); pChoice.Root.gameObject.SetActive(false);
                if (j != null) ApplyState(j["state"]);
                var lines = j != null && j["lines"] != null ? j["lines"].AsArray : null;
                if (lines != null && lines.Count > 0) StartCoroutine(PlayLines(lines));
            }));
        }
        // one line after another: in the speaker's texts, on her face, in her voice (the next starts when she has finished)
        IEnumerator PlayLines(JSONArray lines)
        {
            for (int i = 0; i < lines.Count; i++)
            {
                var l = lines[i]; var who = Str(l, "who"); var text = Str(l, "text"); float until;
                if (Array.IndexOf(CAST, who) < 0) { LineTo(talkTo, "<i>" + Esc(text) + "</i>"); continue; }
                LineTo(who, "<b>" + Nice(who) + ":</b> " + Spoken(text)); Unseen(who); WizraReplies++;
                if (who == "margo") MargoHeard(text);
                var body = BodyOf(who);
                if (body != null) { Express(who, body, text); LookAtMe(body); }
                var vid = Str(l, "voice");
                if (voiceOn.val && vid != "" && vid != "null")
                {
                    yield return StartCoroutine(PlayVoice(who, body, vid));
                    var v = VoiceOf(who);
                    until = Time.realtimeSinceStartup + (v.src != null && v.src.clip != null ? v.src.clip.length : 0f) + 0.4f;
                    while (v.src != null && v.src.isPlaying && Time.realtimeSinceStartup < until) yield return null;
                }
                else
                {
                    until = Time.realtimeSinceStartup + Mathf.Min(5f, 1.2f + text.Length * 0.03f);
                    while (Time.realtimeSinceStartup < until) yield return null;
                }
            }
        }

        // ---- a new year, resting ----
        void StartYear(bool again)
        {
            var nm = startName != null ? startName.text.Trim() : "";
            if (nm == "") { Card("Type your name in the box first, then press Start new year.", null, null); return; }
            var body = Obj("name", nm); if (again) body["again"].AsBool = true;
            StartCoroutine(Json("POST", "/story/start", body, (j, e) =>
            {
                if (Flag(j, "running") || (e != null && e.Contains("already running"))) { Card("<b>A story is already running.</b>\nStart again keeps it as a backup and begins a new year.", "Start again", () => StartYear(true)); return; }
                if (e != null) { Card(Esc(e), null, null); return; }
                shownChoice = ""; shownEnding = ""; lastEnding = null; if (pEnd != null) pEnd.Root.gameObject.SetActive(false);
                if (j != null) ApplyState(j["state"]);
                Card("<b>A new year begins.</b>\nDay 1, morning, at the rental cabin.", null, null);
            }));
        }
        void Rest(string until)
        {
            StartCoroutine(Json("POST", "/story/rest", Obj("until", until), (j, e) =>
            {
                if (e != null) { Card(Esc(e), null, null); return; }
                PhoneEvents(j, false);   // notices and selfies from the days that passed
                ApplyState(j["state"]);
                if (lastEnding != null && Str(j["state"], "on") == "false") return;   // the year ended: the ending card stays on top
                Card(SummaryText(j["summary"], until == "sleep" ? "You slept" : until == "skip" ? "Days went by" : "Time passed"), null, null);
            }));
        }
        // a summary card's text: {days, words, texts{who: n}, lines[]}
        static string SummaryText(JSONNode s, string title)
        {
            var sb = new System.Text.StringBuilder("<b>" + title + "</b>");
            if (s == null) return sb.ToString();
            var days = Str(s, "days"); if (days != "" && days != "0") sb.Append("\n" + days + (days == "1" ? " day" : " days"));
            var words = Str(s, "words"); if (words != "" && words != "0") sb.Append("\n" + words + " words written");
            var tx = s["texts"];
            if (tx != null) foreach (var w in CAST) { var n = Str(tx, w); if (n != "" && n != "0") sb.Append("\n" + n + (n == "1" ? " text from " : " texts from ") + Nice(w)); }
            var ls = s["lines"] != null ? s["lines"].AsArray : null;
            if (ls != null) for (int i = 0; i < ls.Count; i++) sb.Append("\n" + Esc(ls[i].Value));
            return sb.ToString();
        }

        // ---- the small card ----
        // a message, with one action button when act is set
        void Card(string text, string actLabel, Action act)
        {
            if (pCard == null) return;
            cardDo = act; cardText.text = text; selfieList = null; cardAsk++; NoCardPic();
            cardAct.gameObject.SetActive(act != null); if (act != null) Ui.SetText(cardAct, actLabel);
            cardPrev.gameObject.SetActive(false); cardNext.gameObject.SetActive(false);
            Middle(pCard);
        }
        void CardPic(string rel)
        {
            if (string.IsNullOrEmpty(rel)) return; int ask = cardAsk;
            Picture(rel, (Texture2D t) =>
            {
                if (ask != cardAsk || cardPic == null) return;
                Pics.Show(cardPic, t, false); cardPicRt.gameObject.SetActive(true); Ui.Bottom(cardTextRt, 132, 60);
            });
        }
        void NoCardPic()
        {
            cardPic.texture = null; cardPic.color = new Color(1, 1, 1, 0); cardPicRt.gameObject.SetActive(false); Ui.Fill(cardTextRt, 0, 0, 0, 60);
        }
        // Margo's selfies: the relay maps Brenai's WebP to our JPG copies (local) when it has one
        void OpenSelfies()
        {
            StartCoroutine(Json("GET", "/story/selfies", null, (j, e) =>
            {
                var list = j != null && j["selfies"] != null ? j["selfies"].AsArray : null;
                if (list == null || list.Count == 0) { Card(e != null ? Esc(e) : "No selfies from Margo yet. Finish a chapter.", null, null); return; }
                Card("", null, null); selfieList = list; selfieAt = list.Count - 1; ShowSelfie();
            }));
        }
        void ShowSelfie()
        {
            if (selfieList == null || selfieList.Count == 0) return;
            var sf = selfieList[selfieAt]; cardAsk++; NoCardPic();
            cardPrev.gameObject.SetActive(true); cardNext.gameObject.SetActive(true);
            cardText.text = "<b>Margo</b>  " + (selfieAt + 1) + " of " + selfieList.Count + "\n" + Esc(Str(sf, "caption")) + (Flag(sf, "local") ? "" : "\n<i>No JPG copy of this one on this PC yet.</i>");
            if (Flag(sf, "local")) CardPic(Str(sf, "file"));
        }
        // a selfie that came with a line or a chapter: in her texts, and on the card
        void SelfieIn(JSONNode sf)
        {
            if (sf == null || sf["file"] == null) return;
            var who = Array.IndexOf(CAST, Str(sf, "who")) >= 0 ? Str(sf, "who") : "margo";
            LineTo(who, "<i>Sent a selfie: " + Esc(Str(sf, "caption")) + "</i>"); Unseen(who);
            Card("<b>" + Nice(who) + " sent a selfie</b>\n" + Esc(Str(sf, "caption")), null, null);
            if (Flag(sf, "local")) CardPic(Str(sf, "file"));
        }
        // the other things that happen alongside a line (from a say or choose answer, not the state)
        void StoryEvent(JSONNode e, string kind)
        {
            var who = Str(e, "who");
            if (kind == "selfie") { SelfieIn(e); return; }
            if (kind == "notice") { Notice(Str(e, "text")); return; }
            if (Array.IndexOf(CAST, who) < 0) return;
            if (kind == "text" && !TextNew(who, Str(e, "text"))) return;   // already in her thread from the inbox
            if (kind == "text") { LineTo(who, "<b>" + Nice(who) + ":</b> " + Spoken(Str(e, "text"))); Unseen(who); }
            else if (kind == "leaves" || kind == "arrives") { LineTo(talkTo, "<i>" + Nice(who) + (kind == "leaves" ? " leaves." : " arrives.") + "</i>"); nextStory = 0; }
        }

        // ---- places ----
        void RefreshPlaces()
        {
            if (storyPlaces == null) return;
            StartCoroutine(Json("GET", "/story/places", null, (j, e) =>
            {
                for (int i = storyPlaces.childCount - 1; i >= 0; i--) Destroy(storyPlaces.GetChild(i).gameObject);
                var map = j != null ? j["places"] : null;
                for (int i = 0; i < PLACE_IDS.Length; i++)
                {
                    var place = PLACE_IDS[i]; var nice = PLACE_NAMES[i]; bool set = map != null && map[place] != null && map[place].Value != "";
                    var row = Flow.Grid(storyPlaces, new Vector2(170, 48));
                    Ui.Label(Ui.Rect("Name", row), nice, 19, set ? Role.Text : Role.Dim, TextAnchor.MiddleLeft).fontStyle = FontStyle.Bold;
                    Ui.SetOn(Ui.Button(row, set ? "Go" : "Go (no scene)", () => GoTo(place)), set);
                    Ui.Button(row, set ? "Change scene" : "Set scene", () => { pickFor = place; pickFlow.Steps[0].Hint = "Tap the VaM scene that is " + nice + "."; pickFlow.Open(0); });
                }
            }));
        }
        // Brenai moves you first (time passes, people come and go), then VaM loads the place's scene
        void GoTo(string place)
        {
            StartCoroutine(Json("POST", "/story/go", Obj("place", place), (j, e) =>
            {
                if (e != null)
                {
                    Line("<color=#ff8a8a>" + Esc(e) + "</color>");
                    // a choice is waiting: bring its card back
                    if (e.Contains("choice") && pChoice != null && shownChoice != "") Middle(pChoice);
                    else if (e.Contains("over")) Card(Esc(e), null, null);
                    return;
                }
                storyPlace = Str(j, "place") != "" ? Str(j, "place") : place;
                PhoneEvents(j, false);   // notices on the way
                ApplyState(j["state"]);
                Line("<i>" + (Str(j, "note") != "" ? Esc(Str(j, "note")) : "Going to " + PlaceName(storyPlace) + "...") + "</i>");
                // everyone at the place after the move
                var arr = j["arrived"] != null ? j["arrived"].AsArray : null; var here = new List<string>();
                if (arr != null) for (int i = 0; i < arr.Count; i++) { var w = Str(arr[i], "who"); if (Array.IndexOf(CAST, w) >= 0 && !here.Contains(Nice(w))) here.Add(Nice(w)); }
                if (j["state"] != null && j["state"]["day"] != null) Line("<i>" + (here.Count > 0 ? "Here: " + string.Join(", ", here.ToArray()) + "." : "Nobody else is here.") + "</i>");
                if (lastEnding != null && Str(j["state"], "on") == "false") return;
                var sum = j["summary"];
                if (sum != null && (sum["lines"] != null || sum["days"] != null || sum["texts"] != null)) Card(SummaryText(sum, "On the way to " + PlaceName(storyPlace)), null, null);
            }));
        }

        // ---- Margo's call (on the Phone) ----
        void CallMargo() { CallContact("margo"); }
        void MargoHeard(string reply)
        {
            if (callWho != "margo") return;
            var f = Feeling(reply);
            Face(f == "smile" ? "smiling" : f == "frown" ? "stern" : f == "surprise" ? "delighted" : "listening", "");
        }
        // a call face by mood (warm, listening, smiling, delighted, skeptical, stern, evening, weekend)
        void Face(string mood, string caption)
        {
            if (margoInfo == null || callFace == null) return; var calls = margoInfo["call"].AsArray; if (calls == null) return;
            string file = null; for (int i = 0; i < calls.Count; i++) if (calls[i]["mood"].Value == mood) file = calls[i]["file"].Value;
            if (file == null && calls.Count > 0) file = calls[0]["file"].Value;
            if (file == null) return;
            callCaption.text = caption != "" ? caption : "Margo · " + mood;
            int ask = ++faceAsk;   // a slower, older face must not land on top of a newer one
            Picture("margo/" + file, (Texture2D t) => { if (ask == faceAsk && callFace != null && callWho == "margo") { Pics.Show(callFace, t, false); callInitial.text = ""; } });
        }

        // ---- the laptop: the free notebook ----
        void OpenLaptop()
        {
            Show(pLaptop);
            StartCoroutine(Json("GET", "/story/writing", null, (j, e) =>
            {
                if (j == null) { laptopNote.text = e; return; }
                if (laptopText.text == "" && j["text"].Value != "") { laptopTitle.text = j["title"].Value; laptopText.text = j["text"].Value; }
                Count();
            }));
        }
        int Words() { int n = 0; bool inWord = false; foreach (var ch in laptopText.text) { bool w = !char.IsWhiteSpace(ch); if (w && !inWord) n++; inWord = w; } return n; }
        void Count() { if (laptopCount != null) laptopCount.text = Words() + " words"; }
        void SaveWriting()
        {
            var body = Obj("title", laptopTitle.text == "" ? "Untitled" : laptopTitle.text, "text", laptopText.text);
            StartCoroutine(Json("POST", "/story/writing", body, (j, e) => laptopNote.text = e ?? (j["words"].Value + " words saved" + (j["sentToBrenai"].AsBool ? ", sent to Brenai" : " on this PC"))));
        }
        void TellMargo()
        {
            SaveWriting();
            var title = laptopTitle.text == "" ? "my pages" : "\"" + laptopTitle.text + "\"";
            CallMargo(); SayTo("margo", "*sends her " + title + ", " + Words() + " words*", null);
        }

        // ---- the laptop: Write (a beat, then the rhythm round) ----
        void OpenWrite()
        {
            writeOn = false; writeBeat = "";
            writeNote.text = "Pick a beat for this scene.";
            if (storyState != null) WriteInsp(storyState["inspiration"]);
            writeCount.text = "Then press Stop when the marker is in the bright zone. 5 presses.";
            Show(pWrite);
        }
        void PickBeat(string beat)
        {
            if (writeSending) return;
            writeBeat = beat; writePresses = 0; writeTotal = 0; writeSpeed = 0.55f; writePos = 0; writeDir = 1; writeLast = Time.realtimeSinceStartup;
            NewZone(); writeOn = true;
            writeNote.text = "<b>" + Nice(beat) + "</b>. Press Stop when the marker is in the bright zone.";
            writeCount.text = "Press 1 of 5";
        }
        void NewZone() { writeZoneAt = 0.15f + (float)rng.NextDouble() * 0.7f; SetX(writeZone, writeZoneAt, 0.06f); }
        static void SetX(RectTransform rt, float at, float half)
        {
            if (rt == null) return;
            rt.anchorMin = new Vector2(Mathf.Clamp01(at - half), 0); rt.anchorMax = new Vector2(Mathf.Clamp01(at + half), 1);
            rt.offsetMin = Vector2.zero; rt.offsetMax = Vector2.zero;
        }
        // every frame: the marker runs back and forth while a round is on
        void TickWrite()
        {
            float now = Time.realtimeSinceStartup;
            if (!writeOn || pWrite == null || !pWrite.Root.gameObject.activeSelf) { writeLast = now; return; }
            float dt = Mathf.Min(now - writeLast, 0.1f); writeLast = now;
            writePos += writeDir * writeSpeed * dt;
            if (writePos > 1) { writePos = 1; writeDir = -1; }
            if (writePos < 0) { writePos = 0; writeDir = 1; }
            SetX(writeMarker, writePos, 0.012f);
        }
        void WriteStop()
        {
            if (!writeOn) { if (writeBeat == "" && !writeSending) writeNote.text = "Pick a beat first."; return; }
            float acc = Mathf.Clamp01(1f - Mathf.Abs(writePos - writeZoneAt) / 0.3f);
            writeTotal += acc; writePresses++;
            var how = acc >= 0.8f ? "In the zone!" : acc >= 0.5f ? "Close." : "Missed.";
            if (writePresses >= 5) { writeOn = false; writeCount.text = how; SendWrite(writeTotal / 5f); return; }
            writeCount.text = how + "  Press " + (writePresses + 1) + " of 5";
            writeSpeed *= 1.15f; NewZone();
        }
        void SendWrite(float score)
        {
            writeSending = true; var beat = writeBeat;
            writeNote.text = "Writing...";
            var body = Obj("beat", beat); body["score"].AsFloat = score;
            StartCoroutine(Json("POST", "/story/write", body, (j, e) =>
            {
                writeSending = false; writeBeat = "";
                if (e != null) { writeNote.text = "<color=#ff8a8a>" + Esc(e) + "</color>"; writeCount.text = ""; return; }
                var s = "<b>" + Str(j, "words") + " words</b> (" + Mathf.RoundToInt(score * 100) + "% in rhythm)";
                var fin = j["finished"] != null ? j["finished"].AsArray : null;
                if (fin != null) for (int i = 0; i < fin.Count; i++) if (fin[i].Value != "") s += "\n<b><color=#ffd070>Chapter " + fin[i].Value + " finished</color></b>";
                if (Flag(j, "block")) s += "\nWriter's block: half the words.";
                var used = j["inspiration"] != null && j["inspiration"]["used"] != null ? j["inspiration"]["used"].AsArray : null;
                if (used != null && used.Count > 0) { var us = new List<string>(); for (int i = 0; i < used.Count; i++) us.Add(used[i].Value); s += "\nUsed: " + string.Join(", ", us.ToArray()); }
                if (Str(j, "chapter") != "") s += "\nChapter " + Str(j, "chapter") + (Str(j, "chapterWords") != "" ? ", " + Str(j, "chapterWords") + " words a chapter" : "");
                writeNote.text = s; writeCount.text = "Pick a beat to write more.";
                nextStory = 0;
                PhoneEvents(j, false);   // notices and selfies while writing
                if (j["state"] != null && j["state"]["place"] != null) ApplyState(j["state"]);
                if (j["selfie"] != null && j["selfie"]["file"] != null) SelfieIn(j["selfie"]);
            }));
        }
    }
}
