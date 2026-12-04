// Brene for Virt-a-Mate: "From a picture" in the Character flow (Start step).
// Pictures of how a character should look go in Saves/PluginData/Brene/pictures (jpg or png). Tap one: it goes to the relay, whose
// picture reader (a vision model in LM Studio on the PC) answers with traits: hair, skin, build, height, face, clothes (look.mjs).
// Brene then sets the body and face sliders, puts on the closest skin, hair and clothes from the Library, and shows what it read and
// what it did, with buttons to each step (search filled in) to fine-tune. Reset shapes undoes the sliders as usual.
// Part of the Character panel.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using SimpleJSON;
using MVR.FileManagementSecure;

namespace Brene
{
    public partial class Character
    {
        public const string PIC_DIR = "Saves/PluginData/Brene/pictures";
        bool reading;

        // the picture list: tiles of the pictures in the folder
        void OpenPicture()
        {
            build++; section = "Start";
            for (int i = content.childCount - 1; i >= 0; i--) UnityEngine.Object.Destroy(content.GetChild(i).gameObject);
            hint.text = "From a picture: tap the picture of how they should look.";
            search.gameObject.SetActive(false);
            try { FileManagerSecure.CreateDirectory(PIC_DIR); } catch (Exception) { }
            var files = new List<string>();
            foreach (var pat in new string[] { "*.jpg", "*.jpeg", "*.png" }) { try { var f = FileManagerSecure.GetFiles(PIC_DIR, pat); if (f != null) files.AddRange(f); } catch (Exception) { } }
            var br = Ui.Rect("Back", content); br.gameObject.AddComponent<LayoutElement>().minHeight = 48;
            Ui.Stretch(Ui.Button(br, "<  Back to saved looks", () => Show("Start")));
            if (files.Count == 0)
            {
                Say("No pictures yet. Put JPG or PNG pictures of how they should look in your VaM folder, in\n<b>" + PIC_DIR + "</b>\n(the folder is there now), then tap From a picture again.\n\nOne clear picture of the whole person works best. Use pictures of fictional characters, yourself, or people who agreed.");
                note.text = "No pictures in " + PIC_DIR; return;
            }
            var grid = Grid(new Vector2(132, 158));
            var tiles = new List<RawImage>(); var paths = new List<string>();
            foreach (var f in files)
            {
                var path = f.Replace('\\', '/'); var name = path.Substring(path.LastIndexOf('/') + 1);
                var raw = Pics.Tile(grid, name, () => ReadPicture(path)); tiles.Add(raw); paths.Add(path);
            }
            host.StartCoroutine(Lib.Thumbs(tiles, paths));
            note.text = files.Count + " picture(s). Tap one to build " + (person != null ? person.uid : "the person") + " from it.";
        }

        void Say(string text)
        {
            var r = Ui.Rect("Say", content); var t = Ui.Label(r, text, 19, Role.Text, TextAnchor.UpperLeft); t.supportRichText = true;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            r.gameObject.AddComponent<LayoutElement>().minHeight = Mathf.Max(60, 26 * (1 + text.Length / 62 + text.Split('\n').Length));
        }

        void ReadPicture(string path)
        {
            if (reading || person == null) return;
            byte[] bytes = null; try { bytes = FileManagerSecure.ReadAllBytes(path); } catch (Exception e) { note.text = "Could not read the picture: " + e.Message; return; }
            if (bytes == null || bytes.Length < 100) { note.text = "That picture is empty."; return; }
            if (bytes.Length > 11000000) { note.text = "That picture is too big (over 11 MB). Save a smaller copy."; return; }
            var body = new JSONClass(); body["image64"] = Convert.ToBase64String(bytes); body["mime"] = path.ToLowerInvariant().EndsWith(".png") ? "image/png" : "image/jpeg";
            reading = true; var who = person;
            note.text = "Reading the picture on your PC (the first one can take a minute while the reader loads)...";
            host.StartCoroutine(link.Json("POST", "/look/read", body, 300, (JSONNode j, string e) =>
            {
                reading = false;
                if (e != null || j == null) { note.text = e ?? "The relay sent nothing back"; return; }
                if (who == null || who != person) { note.text = "The person changed while reading. Tap the picture again."; return; }
                var t = j["traits"]; if (t == null) { note.text = "The picture reader sent no traits."; return; }
                Result(t, j["model"].Value);
            }));
        }

        static string V(JSONNode t, string k) { var n = t[k]; return n == null ? "" : n.Value; }
        static List<string> L(JSONNode t, string k) { var l = new List<string>(); var a = t[k] != null ? t[k].AsArray : null; if (a != null) for (int i = 0; i < a.Count; i++) if (a[i].Value != "") l.Add(a[i].Value); return l; }

        // what was read, what was done, and where to fine-tune
        void Result(JSONNode t, string model)
        {
            build++;
            for (int i = content.childCount - 1; i >= 0; i--) UnityEngine.Object.Destroy(content.GetChild(i).gameObject);
            hint.text = "From a picture: done. Fine-tune below.";
            var did = new List<string>();
            int shapes = Shape(t);
            if (shapes > 0) did.Add(shapes + " body and face slider(s) set");

            // skin, hair, clothes: the closest names in the Library
            var skinWords = Words(V(t, "skin_tone"), null, L(t, "search_words"));
            var hairWords = Words(V(t, "hair_color") + " " + V(t, "hair_length") + " " + V(t, "hair_style"), null, null);
            var clothWords = Words(string.Join(" ", L(t, "clothing_style").ToArray()) + " " + string.Join(" ", L(t, "clothing_items").ToArray()), null, null);
            did.Add(Wear("skin", skinWords));
            did.Add(Wear("hair", hairWords));
            did.Add(Wear("clothing", clothWords));

            var read = new List<string>();
            Add(read, "Hair", V(t, "hair_color") + " " + V(t, "hair_length") + " " + V(t, "hair_style"));
            Add(read, "Skin", V(t, "skin_tone")); Add(read, "Eyes", V(t, "eye_color"));
            Add(read, "Build", V(t, "build") + " " + V(t, "height") + (V(t, "bust") != "" ? ", bust " + V(t, "bust") : "") + (V(t, "waist") != "" ? ", waist " + V(t, "waist") : "") + (V(t, "hips") != "" ? ", hips " + V(t, "hips") : ""));
            Add(read, "Face", V(t, "face_shape") + (V(t, "lips") != "" ? ", lips " + V(t, "lips") : "") + (V(t, "nose") != "" ? ", nose " + V(t, "nose") : "") + (V(t, "age_look") != "" ? ", " + V(t, "age_look") : ""));
            Add(read, "Makeup", V(t, "makeup"));
            Add(read, "Clothes", string.Join(", ", L(t, "clothing_style").ToArray()) + (L(t, "clothing_items").Count > 0 ? ": " + string.Join(", ", L(t, "clothing_items").ToArray()) : ""));
            Say("<b>The picture reader saw</b>\n" + string.Join("\n", read.ToArray()) + "\n\n<b>Brene did</b>\n" + string.Join("\n", did.ToArray()));

            // fine-tune: each step with its search filled in
            var grid = Grid(new Vector2(232, 56));
            Go(grid, "Body sliders", "Body", "");
            Go(grid, "Face sliders", "Face", "");
            Go(grid, "Other skins", "Skin", First(skinWords));
            Go(grid, "Other hair", "Hair", First(hairWords));
            Go(grid, "Other clothes", "Clothes", First(clothWords));
            Go(grid, "Another picture", null, null);
            note.text = "Read by " + model + ". Reset shapes (top right) undoes the sliders.";
        }
        static void Add(List<string> l, string k, string v) { v = v.Trim().Trim(','); if (v != "") l.Add(k + ": " + v); }
        static string First(List<string> w) { return w.Count > 0 ? w[0] : ""; }
        void Go(RectTransform grid, string label, string sec, string q)
        {
            Ui.Button(grid, label, () => { if (sec == null) { OpenPicture(); return; } Show(sec); if (!string.IsNullOrEmpty(q)) Find(q); });
        }

        // the words to look for: split, lowercased, no repeats, no filler
        static List<string> Words(string a, string b, List<string> extra)
        {
            var all = new List<string>();
            foreach (var src in new string[] { a ?? "", b ?? "" }) foreach (var w in src.ToLowerInvariant().Split(new char[] { ' ', ',', '-' }, StringSplitOptions.RemoveEmptyEntries)) if (w.Length > 2 && w != "very" && w != "average" && w != "other" && !all.Contains(w)) all.Add(w);
            if (extra != null) foreach (var w in extra) if (w.Length > 2 && !all.Contains(w)) all.Add(w);
            return all;
        }

        // the Library item of one kind whose name holds the most of the words; put on when at least one word matches
        string Wear(string kind, List<string> words)
        {
            var label = kind == "clothing" ? "Clothes" : kind == "skin" ? "Skin" : "Hair";
            if (words.Count == 0) return label + ": nothing to go on, left as is";
            if (!Lib.Scanned) return label + ": the Library is still being read, pick in the " + label + " step";
            LibItem best = null; int bestScore = 0;
            foreach (var it in Lib.Items)
            {
                if (it.kind != kind) continue; int sc = 0;
                foreach (var w in words) if (it.low.Contains(w)) sc++;
                if (sc > bestScore) { bestScore = sc; best = it; }
            }
            if (best == null) return label + ": no saved " + label.ToLowerInvariant() + " named like \"" + string.Join(" ", words.ToArray()) + "\", left as is";
            var err = apply(kind, best.path, person != null ? person.uid : "");
            return label + ": " + (err == null ? "put on " + best.name : "could not put on " + best.name + " (" + err + ")");
        }

        // traits to sliders: each entry is a friendly slider name (BODY / FACE) and a value; only sliders this person has are set
        int Shape(JSONNode t)
        {
            var set = new List<KeyValuePair<string, float>>();
            Action<string, float> S = (nm, v) => set.Add(new KeyValuePair<string, float>(nm, v));
            switch (V(t, "height")) { case "short": S("Height", -0.5f); break; case "tall": S("Height", 0.5f); break; }
            switch (V(t, "build"))
            {
                case "petite": S("Thin", 0.3f); S("Height", -0.4f); break;
                case "slim": S("Thin", 0.4f); break;
                case "athletic": S("Fit", 0.5f); break;
                case "curvy": S("Hips", 0.4f); S("Bust", 0.3f); S("Glutes", 0.3f); S("Thighs", 0.2f); break;
                case "hourglass": S("Waist", -0.5f); S("Hips", 0.5f); S("Bust", 0.4f); S("Glutes", 0.3f); break;
                case "muscular": S("Fit", 0.8f); S("Arms", 0.3f); S("Shoulders", 0.3f); break;
                case "heavy": S("Heavy", 0.6f); break;
            }
            switch (V(t, "bust")) { case "small": S("Bust", -0.4f); break; case "large": S("Bust", 0.5f); break; case "very large": S("Bust", 0.9f); break; }
            switch (V(t, "waist")) { case "narrow": S("Waist", -0.4f); break; case "wide": S("Waist", 0.4f); break; }
            switch (V(t, "hips")) { case "narrow": S("Hips", -0.3f); break; case "wide": S("Hips", 0.5f); break; }
            switch (V(t, "lips")) { case "thin": S("Lips", -0.4f); break; case "full": S("Lips", 0.5f); break; }
            switch (V(t, "nose")) { case "small": S("Nose width", -0.3f); S("Nose length", -0.3f); break; case "large": S("Nose width", 0.3f); S("Nose length", 0.3f); break; }
            switch (V(t, "eyes_size")) { case "small": S("Eye size", -0.3f); break; case "large": S("Eye size", 0.4f); break; }
            switch (V(t, "face_shape")) { case "round": S("Face width", 0.4f); break; case "long": S("Face width", -0.3f); S("Chin", 0.3f); break; case "square": S("Jaw", 0.5f); break; case "heart": S("Jaw", -0.3f); S("Cheekbones", 0.4f); break; }
            switch (V(t, "age_look")) { case "thirties": S("Age", 0.15f); break; case "forties": S("Age", 0.35f); break; case "older": S("Age", 0.6f); break; }

            var names = Morphs.Names(person); if (names.Count == 0) return 0;
            int n = 0; var done = new List<string>();
            foreach (var kv in set)   // a later entry for the same slider wins (bust from "bust" over bust from "build")
            {
                string[] entry = null;
                foreach (var e in BODY) if (e[0] == kv.Key) entry = e;
                foreach (var e in FACE) if (e[0] == kv.Key) entry = e;
                if (entry == null) continue;
                var m = Match(names, entry); if (m == null) continue;
                var key = person.uid + "|" + m;
                if (!original.ContainsKey(key)) { float o, a1, b1; Morphs.Get(person, m, out o, out a1, out b1); original[key] = o; }
                Morphs.Set(person, m, kv.Value);
                if (!done.Contains(m)) { done.Add(m); n++; }
            }
            return n;
        }
    }
}
