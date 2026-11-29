// Brene for Virt-a-Mate: the Home screen. VaM's start menu, redrawn as Andrew's sketch: a big title, three big pill buttons
// (Hub, Scene Select, Creator) and a Settings link. It opens at every start (untick "Show at start" to stop that) and again from
// the dock's Home button or the radial menu. Nothing of VaM's is removed: every button opens VaM's own screen, or Brene's flow for it.
//
// VaM's Hub, scene browser and preferences are opened by pressing VaM's own button with that label (found by its text), so no
// VaM method has to be named. If none is found, VaM's main menu is shown instead with a note, and the labels Brene saw are written
// to output_log.txt ("Brene home: VaM buttons ...") so the coding session can match them.
// Part of BreneMain.
using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Brene
{
    public partial class BreneMain
    {
        RectTransform homeRt, homeMain, homeSettings; Text homeNote; Button homeShowBtn;
        bool homeOff, homeAtStart, homeLogged;

        void InitHome()
        {
            Add("home", "Home", OpenHome, () => homeRt != null && homeRt.gameObject.activeSelf);
        }

        void BuildHome(Transform root)
        {
            homeRt = Ui.Rect("Home", root); Ui.Fill(homeRt, 0, 0, 0, 0);
            var bg = homeRt.gameObject.AddComponent<Image>(); bg.sprite = null; bg.color = new Color(0, 0, 0, 0.72f);   // dims the scene behind, takes the clicks
            var col = Ui.Rect("Column", homeRt); col.anchorMin = col.anchorMax = new Vector2(0.5f, 0.5f); col.pivot = new Vector2(0.5f, 0.5f); col.sizeDelta = new Vector2(620, 780);
            Ui.Box(col, Role.Panel);

            // close: straight to the scene
            var xr = Ui.Rect("Close", col); xr.anchorMin = xr.anchorMax = new Vector2(1, 1); xr.pivot = new Vector2(1, 1); xr.sizeDelta = new Vector2(52, 52); xr.anchoredPosition = new Vector2(-14, -14);
            var xb = Ui.Button(xr, "x", () => CloseHome(true)); Ui.Stretch(xb);

            var tr = Ui.Rect("Title", col); Ui.Top(tr, 110, 50);
            var t = Ui.Label(tr, "Virt-a-Mate", 66, Role.Text, TextAnchor.MiddleCenter); t.fontStyle = FontStyle.Bold;
            var ar = Ui.Rect("Rule", col); ar.anchorMin = ar.anchorMax = new Vector2(0.5f, 1); ar.pivot = new Vector2(0.5f, 1); ar.sizeDelta = new Vector2(180, 5); ar.anchoredPosition = new Vector2(0, -168);
            Ui.Box(ar, Role.Accent);

            // the three big choices, and the settings page that swaps in for them
            homeMain = Ui.Rect("Main", col); Ui.Fill(homeMain, 60, 210, 60, 150);
            Pill(homeMain, 0, "Hub", "Download scenes, looks and more", OpenHub);
            Pill(homeMain, 1, "Scene Select", "Open a saved scene", OpenScenes);
            Pill(homeMain, 2, "Creator", "Make or change a character", OpenCreator);
            homeSettings = Ui.Rect("Settings", col); Ui.Fill(homeSettings, 60, 210, 60, 150);
            Pill(homeSettings, 0, "VaM settings", "VaM's own preferences", OpenVamSettings);
            Pill(homeSettings, 1, "Look and layout", "Theme, size, move panels", () => { CloseHome(false); pLayout.Root.gameObject.SetActive(true); pLayout.Root.SetAsLastSibling(); });
            Pill(homeSettings, 2, "Glasses and headset", "VITURE setup, 3D, hands", () => { CloseHome(false); glassFlow.Open(0); });
            homeSettings.gameObject.SetActive(false);

            // Settings as a link under the pills (Back when the settings page is showing)
            var sr = Ui.Rect("SettingsLink", col); sr.anchorMin = sr.anchorMax = new Vector2(0.5f, 0); sr.pivot = new Vector2(0.5f, 0); sr.sizeDelta = new Vector2(240, 56); sr.anchoredPosition = new Vector2(130, 86);
            var sl = Ui.Label(sr, "Settings", 30, Role.Text, TextAnchor.MiddleCenter);
            var ur = Ui.Rect("Underline", sr); ur.anchorMin = new Vector2(0.18f, 0); ur.anchorMax = new Vector2(0.82f, 0); ur.pivot = new Vector2(0.5f, 0); ur.sizeDelta = new Vector2(0, 3); ur.anchoredPosition = new Vector2(0, 6);
            Ui.Box(ur, Role.Dim);
            var sh = sr.gameObject.AddComponent<Image>(); sh.color = new Color(0, 0, 0, 0);   // the whole link takes the click
            var sb = sr.gameObject.AddComponent<Button>(); sb.targetGraphic = sh; sr.gameObject.AddComponent<BreneHover>();
            sb.onClick.AddListener(() => { bool s = !homeSettings.gameObject.activeSelf; homeSettings.gameObject.SetActive(s); homeMain.gameObject.SetActive(!s); sl.text = s ? "Back" : "Settings"; homeNote.text = ""; });

            // Tutorials, beside Settings: the Help list (Welcome, Build Wizra, Scene, Glasses, Headset, Library, Layout)
            var tr2 = Ui.Rect("TutorialsLink", col); tr2.anchorMin = tr2.anchorMax = new Vector2(0.5f, 0); tr2.pivot = new Vector2(0.5f, 0); tr2.sizeDelta = new Vector2(240, 56); tr2.anchoredPosition = new Vector2(-130, 86);
            Ui.Label(tr2, "Tutorials", 30, Role.Text, TextAnchor.MiddleCenter);
            var tu = Ui.Rect("Underline", tr2); tu.anchorMin = new Vector2(0.18f, 0); tu.anchorMax = new Vector2(0.82f, 0); tu.pivot = new Vector2(0.5f, 0); tu.sizeDelta = new Vector2(0, 3); tu.anchoredPosition = new Vector2(0, 6);
            Ui.Box(tu, Role.Dim);
            var th = tr2.gameObject.AddComponent<Image>(); th.color = new Color(0, 0, 0, 0);
            var tb = tr2.gameObject.AddComponent<Button>(); tb.targetGraphic = th; tr2.gameObject.AddComponent<BreneHover>();
            tb.onClick.AddListener(() => { CloseHome(false); OpenHelp(); });

            // a note line (when VaM's own button could not be found) and the "Show at start" tick
            var nr = Ui.Rect("Note", col); nr.anchorMin = new Vector2(0, 0); nr.anchorMax = new Vector2(1, 0); nr.pivot = new Vector2(0.5f, 0); nr.sizeDelta = new Vector2(-40, 34); nr.anchoredPosition = new Vector2(0, 50);
            homeNote = Ui.Label(nr, "", 17, Role.Accent, TextAnchor.MiddleCenter);
            var cr = Ui.Rect("ShowAtStart", col); cr.anchorMin = cr.anchorMax = new Vector2(0.5f, 0); cr.pivot = new Vector2(0.5f, 0); cr.sizeDelta = new Vector2(240, 38); cr.anchoredPosition = new Vector2(0, 10);
            homeShowBtn = Ui.Button(cr, "", () => { homeOff = !homeOff; ShowTick(); SaveLayout(); }); Ui.Stretch(homeShowBtn);
            homeShowBtn.GetComponentInChildren<Text>().fontSize = 17;
            ShowTick();
            homeRt.gameObject.SetActive(false);
        }

        void ShowTick() { if (homeShowBtn != null) { Ui.SetText(homeShowBtn, (homeOff ? "[  ]" : "[x]") + "  Show at start"); Ui.SetOn(homeShowBtn, !homeOff); } }

        // one big pill: the name, and a small line under it saying what it opens
        void Pill(RectTransform parent, int row, string name, string about, Action run)
        {
            var r = Ui.Rect("Pill " + name, parent); r.anchorMin = new Vector2(0, 1); r.anchorMax = new Vector2(1, 1); r.pivot = new Vector2(0.5f, 1);
            r.sizeDelta = new Vector2(0, 112); r.anchoredPosition = new Vector2(0, -row * 140);
            var b = Ui.Button(r, "", () => { try { run(); } catch (Exception e) { Report("Brene home " + name + ": " + e.Message); } Refresh(); });
            Ui.Stretch(b); var img = b.GetComponent<Image>(); img.sprite = Theme.Pill;
            var lt = b.GetComponentInChildren<Text>(); lt.text = name; lt.fontSize = 38; lt.fontStyle = FontStyle.Bold; lt.alignment = TextAnchor.UpperCenter;
            lt.rectTransform.offsetMax = new Vector2(-8, -18);
            var sub = Ui.Label(b.transform, about, 18, Role.Dim, TextAnchor.LowerCenter); sub.rectTransform.offsetMin = new Vector2(8, 16);
        }

        void OpenHome()
        {
            if (homeRt == null) return;
            homeSettings.gameObject.SetActive(false); homeMain.gameObject.SetActive(true);
            var link = homeRt.Find("Column/SettingsLink/Text"); if (link != null) link.GetComponent<Text>().text = "Settings";
            homeNote.text = ""; ShowTick();
            if (radial != null) radial.Close();
            // a short screen (or a big panel size): the card shrinks to fit, so its top never runs off
            var col = homeRt.Find("Column"); var bs = BoardSize();
            if (col != null) { float k = Mathf.Min(1f, Mathf.Min((bs.y - 40f) / 780f, (bs.x - 40f) / 620f)); col.localScale = new Vector3(k, k, 1f); }
            homeRt.gameObject.SetActive(true); homeRt.SetAsLastSibling();
            Refresh();
        }
        // Creator: with the tours on, the Build Wizra tutorial walks through it; else straight into the Character flow
        void OpenCreator()
        {
            CloseHome(false);
            Lesson wiz = null; foreach (var l in lessons) if (l.Name == "Build Wizra") wiz = l;
            if (!tourOff && wiz != null && coach != null && !coach.Running) coach.Start(wiz); else chr.Open(null);
        }
        // toScene: closed with x (straight to the scene). At start, that is when the Welcome tour gets its turn.
        void CloseHome(bool toScene)
        {
            if (homeRt == null) return;
            homeRt.gameObject.SetActive(false);
            if (homeAtStart) { homeAtStart = false; if (toScene && !tourOff) welcomeAt = Time.realtimeSinceStartup + 0.8f; }
            Refresh();
        }

        // ---- VaM's own screens, by pressing VaM's own buttons ----
        static readonly string[] HUB = new string[] { "Hub", "Open Hub", "Hub Browse", "Browse Hub", "VaM Hub", "Open Hub Browser" };
        static readonly string[] SCENES = new string[] { "Scene Browser", "Open Scene Browser", "Browse Scenes", "Open Scene", "Load Scene", "Open" };
        static readonly string[] PREFS = new string[] { "User Preferences", "Preferences", "Open User Preferences", "Settings" };

        void OpenHub() { StartCoroutine(PressVam(HUB, "Hub", null)); }
        void OpenScenes() { StartCoroutine(PressVam(SCENES, "Scene browser", () => Send("LoadSceneDialog"))); }
        void OpenVamSettings() { StartCoroutine(PressVam(PREFS, "Preferences", null)); }

        // show VaM's menu (its buttons only exist while it is open), wait a moment, then press the first button whose label matches.
        // fallback: run instead of the note, when given
        IEnumerator PressVam(string[] labels, string what, Action fallback)
        {
            Button hit = FindVam(labels);
            if (hit == null) { Send("ToggleMainHUD"); float until = Time.realtimeSinceStartup + 0.4f; while (Time.realtimeSinceStartup < until) yield return null; hit = FindVam(labels); }
            if (hit != null)
            {
                CloseHome(false);
                try { hit.onClick.Invoke(); } catch (Exception e) { Report("Brene home: VaM's " + what + " button failed: " + e.Message); }
                yield break;
            }
            LogVamButtons();
            if (fallback != null) { CloseHome(false); fallback(); yield break; }
            CloseHome(false);
            homeLogged = true;
            Report("Brene home: could not find VaM's " + what + " button. VaM's menu is open instead; pick " + what + " there. (Labels seen are in output_log.txt.)");
        }

        Button FindVam(string[] labels)
        {
            var mine = new HashSet<Transform>(); foreach (var c in Canvases()) if (c != null) mine.Add(c.transform);
            var found = new List<Button>();
            foreach (var b in UnityEngine.Object.FindObjectsOfType<Button>())
            {
                if (b == null || !b.gameObject.activeInHierarchy) continue;
                var cv = b.GetComponentInParent<Canvas>(); if (cv != null && mine.Contains(cv.rootCanvas.transform)) continue;
                if (b.GetComponentInParent<Atom>() != null) continue;   // a person's or object's own panel
                found.Add(b);
            }
            // in the order given: the most specific label first
            for (int i = 0; i < labels.Length; i++)
                foreach (var b in found) { var t = b.GetComponentInChildren<Text>(); if (t != null && string.Equals(t.text.Trim(), labels[i], StringComparison.OrdinalIgnoreCase)) return b; }
            return null;
        }

        // every VaM button label in sight, once per start, so the right ones can be matched from the log
        void LogVamButtons()
        {
            if (homeLogged) return; homeLogged = true;
            var names = new List<string>();
            var mine = new HashSet<Transform>(); foreach (var c in Canvases()) if (c != null) mine.Add(c.transform);
            foreach (var b in UnityEngine.Object.FindObjectsOfType<Button>())
            {
                if (b == null || b.GetComponentInParent<Atom>() != null) continue;
                var cv = b.GetComponentInParent<Canvas>(); if (cv != null && mine.Contains(cv.rootCanvas.transform)) continue;
                var t = b.GetComponentInChildren<Text>(); if (t == null) continue;
                var s = t.text.Trim(); if (s != "" && s.Length < 40 && !names.Contains(s)) names.Add(s);
            }
            UnityEngine.Debug.Log("Brene home: VaM buttons in sight: " + string.Join(" | ", names.ToArray()));
        }
    }
}
