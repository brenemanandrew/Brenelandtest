// Brene for Virt-a-Mate: personality and reactions for the cast (steps 9 and 10 of the Character flow).
//   Personality  lives in Brenai (her persona and temperament: warmth, sarcasm, playfulness...). Shown here as bars, read from
//                Brenai through the relay; it changes as you spend time with her. Edited in Brenai's robot panel.
//   Reactions    what she does when you touch a part of her: a face (smile, frown, surprise or none) and whether she is told,
//                so she can answer it in words in her next reply (Brenai's own touch notes, the same as in the app).
//                Touches come from your hands in VR, or the webcam hands on a monitor; Test tries one without touching.
//                A touch counts when a hand first reaches the part (not again while it stays there).
//   Answering    like Brenai: with "Touch makes her answer" on (plugin settings), a touch on a part whose "Tell her" is on also
//                sends her a plain action line as your message ("*gently pats your head*"), at most every 45 s per character.
//                It goes through the relay's /story/say like anything you text her, so it shows in her texts and her reply is
//                spoken. Between those, she is told quietly (/story/touch) as before.
//                The parts are Brenai's own touch areas (head, face, hair, shoulder, arm, hand, belly, knee). Brenai keeps
//                chest, hips and thighs off limits, so they are not offered here.
// Part of BreneMain.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.XR;
using SimpleJSON;

namespace Brene
{
    public partial class BreneMain
    {
        static readonly string[] ZONES = { "head", "face", "hair", "shoulder", "arm", "hand", "belly", "knee" };
        static readonly string[] FACES = { "none", "smile", "frown", "surprise" };
        JSONStorableString reactions;   // {"wizra":{"head":{"face":"smile","tell":true}, ...}, ...}
        readonly Dictionary<string, float> lastTouch = new Dictionary<string, float>();
        readonly Dictionary<string, bool> touching = new Dictionary<string, bool>();   // who|zone: a hand is on it now
        readonly Dictionary<string, float> lastSaid = new Dictionary<string, float>();  // who: when a touch last made her answer
        JSONStorableBool touchTalk;
        const float TOUCH_TALK_GAP = 45f;
        // what you do, as the line she answers (one per part; plain, never more than these)
        static string TouchLine(string zone)
        {
            switch (zone)
            {
                case "head": return "*gently pats your head*";
                case "face": return "*pokes your cheek*";
                case "hair": return "*brushes a hand over your hair*";
                case "shoulder": return "*rests a hand on your shoulder*";
                case "arm": return "*touches your arm*";
                case "hand": return "*touches your hand*";
                case "belly": return "*pokes your belly*";
                case "knee": return "*taps your knee*";
                default: return null;
            }
        }
        public int ReactionTests;
        readonly Dictionary<Atom, Dictionary<string, Transform>> parts = new Dictionary<Atom, Dictionary<string, Transform>>();

        void InitReactions()
        {
            reactions = new JSONStorableString("Cast reactions", "{}", (string v) => { }); RegisterString(reactions);
            touchTalk = new JSONStorableBool("Touch makes her answer (every 45 s at most)", true, (bool v) => { }); RegisterBool(touchTalk); CreateToggle(touchTalk, true);
        }
        string CastOf(Atom a) { if (a == null) return null; foreach (var w in CAST) if (BodyUid(w) == a.uid) return w; return null; }

        // ---- the rules, with defaults: smile and tell for the friendly ones, surprise for the face ----
        string FaceFor(string who, string zone) { var r = Rule(who, zone); return r != null && r["face"] != null ? r["face"].Value : (zone == "face" ? "surprise" : zone == "belly" || zone == "knee" ? "none" : "smile"); }
        bool TellFor(string who, string zone) { var r = Rule(who, zone); return r == null || r["tell"] == null || r["tell"].AsBool; }
        JSONNode Rule(string who, string zone) { try { var j = JSON.Parse(reactions.val); return j != null && j[who] != null && j[who][zone] != null && j[who][zone]["face"] != null ? j[who][zone] : null; } catch (Exception) { return null; } }
        void SetRule(string who, string zone, string face, bool tell)
        {
            JSONClass j = null; try { j = JSON.Parse(reactions.val) as JSONClass; } catch (Exception) { }
            if (j == null) j = new JSONClass();
            var r = new JSONClass(); r["face"] = face; r["tell"].AsBool = tell; j[who][zone] = r;
            reactions.val = j.ToString();
        }

        // ---- step 9: personality ----
        void BuildPersonality(RectTransform c, Atom person)
        {
            var who = CastOf(person);
            if (who == null) { CastPicker(c, person, "Who is " + person.uid + "? Her personality comes from Brenai, so pick which of the cast she is:"); return; }
            Flow.Say(c, Nice(who) + "'s personality lives in Brenai: her persona and temperament. It shifts as you spend time with her. Change her persona in Brenai's robot panel (owner only).");
            var holder = Ui.Rect("Traits", c); var v = holder.gameObject.AddComponent<VerticalLayoutGroup>(); v.spacing = 4; v.childControlHeight = true; v.childControlWidth = true; v.childForceExpandHeight = false;
            Flow.Say(holder, "Reading from Brenai...");
            StartCoroutine(Json("GET", "/story/personality?who=" + who, null, (j, e) =>
            {
                for (int i = holder.childCount - 1; i >= 0; i--) Destroy(holder.GetChild(i).gameObject);
                if (j == null || e != null) { Flow.Say(holder, e ?? "No answer"); return; }
                var t = j["traitList"].AsArray;   // a list from the relay (VaM's checker refuses some ways of walking a JSON object)
                if (t != null) for (int i = 0; i < t.Count; i++) Bar(holder, Nice(t[i]["name"].Value), t[i]["value"].AsFloat / 100f);
                if (j["mood"] != null && j["mood"].Value != "") Flow.Say(holder, "Mood right now: " + j["mood"].Value);
                if (j["feeling"] != null && j["feeling"].Value != "") Flow.Say(holder, "Feeling: " + j["feeling"].Value);
            }));
        }
        void Bar(RectTransform parent, string label, float v)
        {
            var row = Ui.Rect("Trait " + label, parent); row.gameObject.AddComponent<LayoutElement>().minHeight = 34;
            var l = Ui.Rect("L", row); Ui.Span(l, 0, 0.34f); Ui.Label(l, label, 18, Role.Text, TextAnchor.MiddleLeft);
            var track = Ui.Rect("Track", row); track.anchorMin = new Vector2(0.36f, 0.3f); track.anchorMax = new Vector2(1, 0.7f); track.offsetMin = track.offsetMax = Vector2.zero; Ui.Box(track, Role.Field);
            var fill = Ui.Rect("Fill", track); fill.anchorMin = Vector2.zero; fill.anchorMax = new Vector2(Mathf.Clamp01(v), 1); fill.offsetMin = fill.offsetMax = Vector2.zero; Ui.Box(fill, Role.Accent);
        }
        void CastPicker(RectTransform c, Atom person, string say)
        {
            Flow.Say(c, say); var g = Flow.Grid(c, new Vector2(140, 56));
            foreach (var w in CAST) { var who = w; Ui.Button(g, Nice(who), () => { SetBody(who, person.uid); ShowBody(); chr.Redraw(); }); }
        }

        // ---- step 10: reactions ----
        void BuildReactions(RectTransform c, Atom person)
        {
            var who = CastOf(person);
            if (who == null) { CastPicker(c, person, "Reactions belong to a member of the cast. Who is " + person.uid + "?"); return; }
            Flow.Say(c, "What " + Nice(who) + " does when you touch each part. Tap the face to change it. \"Tell her\" lets her answer it in words. Test tries it now.");
            foreach (var z in ZONES)
            {
                var zone = z; var row = Flow.Grid(c, new Vector2(140, 50));
                Ui.Label(Ui.Rect("Zone", row), Nice(zone), 19, Role.Text, TextAnchor.MiddleLeft).fontStyle = FontStyle.Bold;
                var face = FaceFor(who, zone); var tell = TellFor(who, zone);
                Ui.Button(row, "Face: " + face, () => { SetRule(who, zone, FACES[(Array.IndexOf(FACES, FaceFor(who, zone)) + 1) % FACES.Length], TellFor(who, zone)); chr.Redraw(); });
                Ui.SetOn(Ui.Button(row, tell ? "Tell her: yes" : "Tell her: no", () => { SetRule(who, zone, FaceFor(who, zone), !TellFor(who, zone)); chr.Redraw(); }), tell);
                Ui.Button(row, "Test", () => { ReactionTests++; Touch(who, zone, true); });
            }
        }

        // ---- a touch ----
        void Touch(string who, string zone, bool test)
        {
            var body = BodyOf(who); var face = FaceFor(who, zone);
            if (body != null && face != "none") Express(who, body, "*" + (face == "smile" ? "smiles" : face == "frown" ? "frowns" : "gasps") + "*");
            if (body != null) LookAtMe(body);
            if (!TellFor(who, zone)) { if (test) chr.Note(Nice(who) + " reacted (not told)."); return; }
            // out loud: your action as a message to her, so she answers it (at most every 45 s for each of them)
            float now = Time.realtimeSinceStartup, said; var line = TouchLine(zone);
            if (touchTalk != null && touchTalk.val && line != null && (!lastSaid.TryGetValue(who, out said) || now - said >= TOUCH_TALK_GAP))
            {
                lastSaid[who] = now;
                SayTo(who, line, null);
                if (test) chr.Note(Nice(who) + " felt it and will answer out loud (see her texts).");
                return;
            }
            // quietly: Brenai's touch note, so she can answer it in her next reply
            {
                var b = Obj("who", who, "zone", zone);
                StartCoroutine(Json("POST", "/story/touch", b, (j, e) => { if (test) chr.Note(e != null ? e : j["note"] != null && j["note"].Value != "" ? j["note"].Value : Nice(who) + " felt it: she can answer in her next reply."); }));
            }
        }

        // where each part is on a body (from its physics parts, found by name; any VaM version)
        Transform Part(Atom a, string name)
        {
            Dictionary<string, Transform> d; Transform t;
            // looked up once per body; looked up again if a part it remembered is gone (the look was changed and VaM rebuilt her)
            if (!parts.TryGetValue(a, out d) || (d.TryGetValue(name, out t) && t == null))
            { d = new Dictionary<string, Transform>(); foreach (var rb in a.GetComponentsInChildren<Rigidbody>(true)) if (rb != null && !d.ContainsKey(rb.name)) d[rb.name] = rb.transform; parts[a] = d; }
            return d.TryGetValue(name, out t) ? t : null;
        }
        // people who left the scene (another scene was opened) are dropped, so a long session does not keep every body it has seen
        void ForgetGoneBodies()
        {
            if (parts.Count == 0) return;
            foreach (var a in new List<Atom>(parts.Keys)) if (a == null) parts.Remove(a);
        }
        List<Vector3> ZonePoints(Atom a, string zone)
        {
            var l = new List<Vector3>(); var head = Part(a, "head");
            Action<string> add = n => { var t = Part(a, n); if (t != null) l.Add(t.position); };
            switch (zone)
            {
                case "head": if (head != null) l.Add(head.position + head.up * 0.11f); break;
                case "face": if (head != null) l.Add(head.position + head.forward * 0.09f + head.up * 0.03f); break;
                case "hair": if (head != null) l.Add(head.position - head.forward * 0.09f + head.up * 0.05f); break;
                case "shoulder": add("lShldr"); add("rShldr"); break;
                case "arm": add("lForeArm"); add("rForeArm"); break;
                case "hand": add("lHand"); add("rHand"); break;
                case "belly": add("abdomen"); break;
                case "knee": add("lShin"); add("rShin"); break;
            }
            return l;
        }

        // every frame: your hands (VR controllers, or the webcam hands) against each cast member's parts. A touch is the moment a
        // hand comes within 9 cm of a part; it ends once every hand is 12 cm away (so a hand resting on the edge does not repeat it),
        // and the same part reacts at most every 1.5 s.
        void TickReactions()
        {
            var hands = new List<Vector3>();
            if (vr)
            {
                Vector3 p; Quaternion r;
                if (XrPose(XRNode.LeftHand, out p, out r)) hands.Add(p);
                if (XrPose(XRNode.RightHand, out p, out r)) hands.Add(p);
            }
            else hands.AddRange(vit.HandPoints());
            if (hands.Count == 0) { touching.Clear(); return; }
            float now = Time.realtimeSinceStartup;
            foreach (var who in CAST)
            {
                var body = BodyOf(who); if (body == null) continue;
                foreach (var zone in ZONES)
                {
                    var key = who + "|" + zone; bool was; touching.TryGetValue(key, out was);
                    float nearest = 1f;
                    foreach (var p in ZonePoints(body, zone)) foreach (var hp in hands) nearest = Mathf.Min(nearest, Vector3.Distance(p, hp));
                    if (was) { if (nearest > 0.12f) touching[key] = false; continue; }   // still held: nothing new
                    if (nearest >= 0.09f) continue;
                    touching[key] = true;
                    float last; if (lastTouch.TryGetValue(key, out last) && now - last < 1.5f) continue;
                    lastTouch[key] = now; Touch(who, zone, false);
                }
            }
        }
    }
}
