// Brene for Virt-a-Mate: the wrist band and its ring menu, in a headset. Part of BreneMain.
//   The band   a thin glowing band a little up your left forearm (behind the controller along its backward axis, "Wrist band
//              distance" in the plugin settings), shown whenever the left controller is tracked. It is eased toward the
//              controller each frame so it does not jitter. Its button sits on the side facing your head.
//   The ring   touch the band's button with your right fingertip: a ring of choices opens 20 cm above the wrist, facing you,
//              and stays where it opened (it does not follow the hand). Up to 8 petals a page; "More" shows the next page.
//              The centre goes back a page, then back a level, then closes. Choices: Board, Phone, See my room, Bring board
//              here, then the radial menu's top ring (a choice with more inside opens as a new ring).
//   Choosing   push the right fingertip into a petal: it fires as the tip enters (not while it stays), at most every 0.35 s.
//              The petal under the fingertip lights up in the accent colour. VaM's laser can press the petals too.
//              No buzz: VaM plugins cannot reach the controllers' haptics.
// The band replaces the earlier pop-up wrist dock (raise your wrist and look at it); every dock button is in the ring.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.XR;

namespace Brene
{
    public partial class BreneMain
    {
        const float BAND_UNIT = 0.0005f;                      // metres per canvas unit on the band and the ring (half a millimetre)
        const float BAND_R = 0.034f;                          // the band's radius around the forearm
        const float RING_UP = 0.20f;                          // how far above the wrist the ring opens
        const float RING_R = 140f, RING_PETAL = 104f, RING_CORE = 84f;   // petals 7 cm out, 5.2 cm across; the centre 4.2 cm
        const int RING_MAX = 8;                               // petals a page
        JSONStorableFloat bandBack; JSONStorableBool laserJs, handsJs; bool laserOn;
        Vector3 bandArmPos; Quaternion bandArmRot; bool bandFresh = true;
        GameObject ringGo; Canvas ringCanvas; RectTransform ringRoot; Button ringCore, ringNear; RItem ringMore;
        readonly List<Button> ringBtns = new List<Button>(); readonly List<RItem> ringShown = new List<RItem>();
        class RingLevel { public List<RItem> items; public int from; public List<int> pages; public string title; }
        readonly Stack<RingLevel> ringLevels = new Stack<RingLevel>();
        List<RItem> ringItems; List<int> ringPages = new List<int>(); int ringFrom; string ringTitle = "Brene";
        int ringInside = -1; bool ringFresh; float ringFiredAt = -10;
        public int RingOpens;   // the tutorial waits on it

        void InitBand()
        {
            // how far up the forearm the band sits, behind the controller (controllers and arms differ)
            // VaM's laser pointers on Brene's panels: off, so your fingertip presses them and VaM does not put a laser on them.
            // (VaM's own menus keep their lasers.) Takes effect the next time the headset starts or Brene reloads.
            laserJs = new JSONStorableBool("VaM lasers on Brene panels", false, (bool v) => laserOn = v); RegisterBool(laserJs); CreateToggle(laserJs, true); laserOn = laserJs.val;
            // Brene's own 3D hands in the headset: off by default, since VaM's hands (Navigation / VR 2 tab) show where yours are
            handsJs = new JSONStorableBool("Brene 3D hands (VR)", false, (bool v) => { }); RegisterBool(handsJs); CreateToggle(handsJs, true);
            bandBack = new JSONStorableFloat("Wrist band distance (m)", 0.14f, (float v) => { }, 0.03f, 0.2f); RegisterFloat(bandBack); CreateSlider(bandBack, true);
        }

        // ---- the band ----
        void BuildBand()
        {
            wristGo = new GameObject("Brene wrist band");
            wristCanvas = wristGo.AddComponent<Canvas>(); wristCanvas.renderMode = RenderMode.WorldSpace; wristCanvas.worldCamera = Cam();
            wristGo.AddComponent<GraphicRaycaster>();
            // the canvas is the button's face: 5.6 cm along the forearm (x, toward the hand) by 2.8 cm (y)
            var rt = (RectTransform)wristGo.transform; rt.pivot = new Vector2(0.5f, 0.5f); rt.sizeDelta = new Vector2(112, 56); rt.localScale = Vector3.one * BAND_UNIT;
            // the band: thin strips all the way round the forearm, a bracelet 9 mm wide; the forearm runs along the canvas's x
            float r = BAND_R / BAND_UNIT; int n = 18;
            for (int i = 0; i < n; i++)
            {
                float a = i * Mathf.PI * 2f / n;
                var s = Ui.Rect("Band " + i, rt); s.anchorMin = s.anchorMax = new Vector2(0.5f, 0.5f); s.sizeDelta = new Vector2(18, r * Mathf.PI * 2f / n + 2f);
                s.localPosition = new Vector3(0, Mathf.Sin(a) * r, r - Mathf.Cos(a) * r + 4f);   // 2 mm behind the button at the front
                s.localRotation = Quaternion.Euler(a * 57.2958f, 0, 0);                           // each strip faces outward
                var im = Ui.Box(s, Role.Accent); im.sprite = null; im.type = Image.Type.Simple; im.raycastTarget = false;
            }
            var b = Ui.Button(rt, "Menu", ToggleRing); Ui.Fill((RectTransform)b.transform, 0, 0, 0, 0); Ui.WithIcon(b, "ring");
            Theme.ApplyAll(rt);
            if (laserOn) Send("AddCanvas", wristCanvas);
            wristGo.SetActive(false); bandFresh = true;
        }

        // every frame in VR: on the left forearm while the controller is tracked, the button turned toward your head
        void Band()
        {
            if (wristGo == null) return; var h = HeadT();
            Vector3 hand; Quaternion hr;
            if (h == null || !XrPose(XRNode.LeftHand, out hand, out hr)) { if (wristGo.activeSelf) wristGo.SetActive(false); bandFresh = true; return; }
            // eased toward the controller (about 50 ms behind it), so tracking noise does not shake the band
            if (bandFresh) { bandArmPos = hand; bandArmRot = hr; bandFresh = false; }
            else { float k = Mathf.Clamp01(Time.deltaTime * 18f); bandArmPos = Vector3.Lerp(bandArmPos, hand, k); bandArmRot = Quaternion.Slerp(bandArmRot, hr, k); }
            var axis = bandArmRot * Vector3.forward;                                                  // along the forearm, toward the hand
            float back = bandBack != null ? bandBack.val : 0.14f;
            var centre = bandArmPos + bandArmRot * new Vector3(0, -0.01f, -back);                     // up the forearm, on its middle
            // the side of the forearm facing your head: the way to the head, square to the forearm
            var toHead = h.position - centre; var side = toHead - axis * Vector3.Dot(toHead, axis);
            if (side.sqrMagnitude < 0.000001f) side = bandArmRot * Vector3.up;
            side.Normalize();
            var t = wristGo.transform;
            t.rotation = Quaternion.LookRotation(-side, Vector3.Cross(-side, axis));                  // faces you, x along the forearm
            t.position = centre + side * BAND_R;
            if (!wristGo.activeSelf) wristGo.SetActive(true);
        }

        // ---- the ring ----
        void ToggleRing() { if (ringGo != null) CloseRing(); else OpenRing(); }

        void OpenRing()
        {
            var h = HeadT(); if (h == null || wristGo == null) return;
            var at = wristGo.transform.position + Vector3.up * RING_UP;
            ringGo = new GameObject("Brene wrist ring");
            ringCanvas = ringGo.AddComponent<Canvas>(); ringCanvas.renderMode = RenderMode.WorldSpace; ringCanvas.worldCamera = Cam(); ringCanvas.sortingOrder = 45;
            ringGo.AddComponent<GraphicRaycaster>();
            var rt = (RectTransform)ringGo.transform; rt.pivot = new Vector2(0.5f, 0.5f); rt.sizeDelta = Vector2.one * (RING_R * 2 + RING_PETAL + 30); rt.localScale = Vector3.one * BAND_UNIT;
            rt.position = at; rt.rotation = Quaternion.LookRotation(at - h.position);   // where it opened, facing you; it stays there
            if (laserOn) Send("AddCanvas", ringCanvas);
            ringLevels.Clear(); ringPages = new List<int>(); ringItems = RingTop(); ringFrom = 0; ringTitle = "Brene";
            RingOpens++;
            RingShow();
        }

        // the ring's top level: the old wrist dock's buttons, then the radial menu's top ring
        List<RItem> RingTop()
        {
            var l = new List<RItem>();
            l.Add(new RItem("Board", ToggleBoard) { On = () => canvasGo != null && canvasGo.activeSelf });
            l.Add(new RItem("Phone", () => { BoardUp(); OpenPhone(); }));
            l.Add(new RItem("See my room", () => { mrOn.val = !mrOn.val; }) { On = () => mrOn != null && mrOn.val });   // mixed reality, one touch away for safety
            l.Add(new RItem("Bring board here", PlaceBoard));
            foreach (var it in MenuItems()) if (it.Label != "Bring board here") l.Add(BoardFirst(it));
            return l;
        }
        // the radial's choices open things on the board, so the board comes up first
        RItem BoardFirst(RItem it)
        {
            if (it.Kids != null)
            {
                var kids = new List<RItem>(); foreach (var k in it.Kids) kids.Add(BoardFirst(k));
                var sub = new RItem(it.Label, kids); sub.On = it.On; return sub;
            }
            var run = it.Run;
            var o = new RItem(it.Label, () => { BoardUp(); if (radial != null && radial.BeforeRun != null) radial.BeforeRun(); if (run != null) run(); });
            o.On = it.On; return o;
        }
        void BoardUp() { if (canvasGo != null && !canvasGo.activeSelf) ToggleBoard(); }

        // draws the current page: its petals round the centre, the first at the top and then clockwise
        void RingShow()
        {
            if (ringGo == null) return;
            if (ringRoot != null) Destroy(ringRoot.gameObject);
            ringBtns.Clear(); ringShown.Clear(); ringNear = null; ringCore = null; ringMore = null;
            ringRoot = Ui.Rect("Petals", ringGo.transform); Ui.Fill(ringRoot, 0, 0, 0, 0);
            var shade = Ui.Rect("Shade", ringRoot); shade.anchorMin = shade.anchorMax = new Vector2(0.5f, 0.5f); shade.sizeDelta = Vector2.one * (RING_R * 2 + RING_PETAL + 24);
            var si = Ui.Box(shade, Role.Panel); si.sprite = BreneIcons.Get("disc"); si.type = Image.Type.Simple; si.raycastTarget = false;
            int left = ringItems.Count - ringFrom; bool more = left > RING_MAX; int count = more ? RING_MAX - 1 : left;
            for (int i = 0; i < count; i++) ringShown.Add(ringItems[ringFrom + i]);
            if (more) { ringMore = new RItem("More", (Action)null); ringShown.Add(ringMore); }
            for (int i = 0; i < ringShown.Count; i++)
            {
                var it = ringShown[i]; int idx = i;
                float a = Mathf.PI / 2 - i * Mathf.PI * 2 / ringShown.Count;
                var b = Ui.Button(ringRoot, it.Label + (it.Kids != null ? " >" : ""), () => RingChoose(idx));   // the laser can press it too
                var prt = (RectTransform)b.transform; prt.anchorMin = prt.anchorMax = new Vector2(0.5f, 0.5f); prt.sizeDelta = Vector2.one * RING_PETAL;
                prt.anchoredPosition = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * RING_R;
                Round(b, 17);
                if (it == ringMore) { var sk = b.GetComponent<Skin>(); if (sk != null) sk.role = Role.Title; }
                ringBtns.Add(b);
            }
            bool back = ringPages.Count > 0 || ringLevels.Count > 0;
            ringCore = Ui.Button(ringRoot, back ? "< Back" : "Close", RingBack);
            var crt = (RectTransform)ringCore.transform; crt.anchorMin = crt.anchorMax = new Vector2(0.5f, 0.5f); crt.sizeDelta = Vector2.one * RING_CORE; crt.anchoredPosition = Vector2.zero;
            Round(ringCore, 16); var ck = ringCore.GetComponent<Skin>(); if (ck != null) ck.role = Role.Title;
            var title = Ui.Rect("Title", ringRoot); title.anchorMin = title.anchorMax = new Vector2(0.5f, 1f); title.sizeDelta = new Vector2(260, 30); title.anchoredPosition = new Vector2(0, 14);
            Ui.Label(title, ringTitle, 18, Role.Text, TextAnchor.MiddleCenter).fontStyle = FontStyle.Bold;
            Theme.ApplyAll(ringRoot);
            RingRefresh();
            ringFresh = true;   // a finger already in a petal of the new page has to come out before it can choose
        }
        static void Round(Button b, int font)
        {
            var img = b.GetComponent<Image>(); if (img != null) { img.sprite = BreneIcons.Get("disc"); img.type = Image.Type.Simple; }
            var t = b.GetComponentInChildren<Text>(); if (t != null) { t.fontSize = font; t.fontStyle = FontStyle.Bold; }
        }
        // the petals that switch something show whether it is on
        void RingRefresh()
        {
            if (ringGo == null) return;
            for (int i = 0; i < ringBtns.Count && i < ringShown.Count; i++)
            {
                var it = ringShown[i]; if (it == null || it.On == null || ringBtns[i] == null) continue;
                bool on = false; try { on = it.On(); } catch (Exception) { }
                Ui.SetOn(ringBtns[i], on);
            }
        }

        void RingChoose(int i)
        {
            if (ringGo == null || i < 0 || i >= ringShown.Count) return;
            var it = ringShown[i];
            if (it == ringMore) { ringPages.Add(ringFrom); ringFrom += RING_MAX - 1; RingShow(); return; }
            if (it.Kids != null)
            {
                ringLevels.Push(new RingLevel { items = ringItems, from = ringFrom, pages = ringPages, title = ringTitle });
                ringItems = it.Kids; ringFrom = 0; ringPages = new List<int>(); ringTitle = it.Label;
                RingShow(); return;
            }
            CloseRing();
            try { if (it.Run != null) it.Run(); } catch (Exception e) { SuperController.LogError("Brene ring " + it.Label + ": " + e.Message); }
            Refresh();
        }
        // the centre: back a page, then back a level, then closed
        void RingBack()
        {
            if (ringGo == null) return;
            if (ringPages.Count > 0) { ringFrom = ringPages[ringPages.Count - 1]; ringPages.RemoveAt(ringPages.Count - 1); RingShow(); return; }
            if (ringLevels.Count > 0) { var l = ringLevels.Pop(); ringItems = l.items; ringFrom = l.from; ringPages = l.pages; ringTitle = l.title; RingShow(); return; }
            CloseRing();
        }
        void CloseRing()
        {
            if (ringNear != null) Hover(ringNear, false);
            if (ringGo != null) { if (ringCanvas != null) Send("RemoveCanvas", ringCanvas); Destroy(ringGo); }
            ringGo = null; ringCanvas = null; ringRoot = null; ringCore = null; ringNear = null; ringMore = null;
            ringBtns.Clear(); ringShown.Clear(); ringLevels.Clear(); ringPages = new List<int>(); ringInside = -1;
        }

        // every frame: the right fingertip against the ring. Near a petal (in front of it, within 6 cm): it lights up. Into it
        // (from 1.5 cm in front of its face to 5 cm through it): chosen, once, as the tip enters.
        void RingPoke(bool ok, Vector3 tip)
        {
            if (ringGo == null) return;
            var h = HeadT();
            if (h != null && Vector3.Distance(h.position, ringGo.transform.position) > 1.5f) { CloseRing(); return; }   // walked away from it
            int near = -1, inside = -1;
            if (ok)
            {
                var lp = ringGo.transform.InverseTransformPoint(tip);   // canvas units, the centre at 0
                float depth = lp.z * BAND_UNIT;                         // metres from the ring's face; below zero is your side
                if (depth > -0.06f && depth < 0.05f)
                    for (int i = 0; i <= ringBtns.Count; i++)           // the petals, then the centre
                    {
                        var b = i < ringBtns.Count ? ringBtns[i] : ringCore; if (b == null) continue;
                        var c = ((RectTransform)b.transform).anchoredPosition; float r = (i < ringBtns.Count ? RING_PETAL : RING_CORE) / 2f;
                        float dx = lp.x - c.x, dy = lp.y - c.y, d = Mathf.Sqrt(dx * dx + dy * dy);
                        if (d < r * 1.1f) { near = i; if (d < r && depth > -0.015f) inside = i; break; }
                    }
            }
            var nb = near < 0 ? null : near < ringBtns.Count ? ringBtns[near] : ringCore;
            if (nb != ringNear) { if (ringNear != null) Hover(ringNear, false); ringNear = nb; if (nb != null) Hover(nb, true); }
            if (inside >= 0) pokeState[1] = 2; else if (near >= 0) pokeState[1] = Mathf.Max(pokeState[1], 1);
            if (ringFresh) { ringFresh = false; ringInside = inside; return; }
            float now = Time.realtimeSinceStartup;
            if (inside >= 0 && inside != ringInside && now - ringFiredAt > 0.35f)
            {
                ringFiredAt = now; ringInside = inside; PokeCount++;
                if (inside < ringBtns.Count) RingChoose(inside); else RingBack();
                return;
            }
            ringInside = inside;
        }
    }
}
