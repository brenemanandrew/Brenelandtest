// Brene for Virt-a-Mate: simple flat icons, drawn in code (no picture files): white shapes on a clear background, tinted by the
// theme where they are used. Built from a few shapes (discs, rings, rounded boxes, thick lines), each smoothed at its edge.
//   phone, person, scene, glasses, book, tools, help, edit, ring, layout   the dock buttons and the panels' title bars
//   disc, halo, glow   round chips, the hand markers' ring and soft glow
//   box, check         the tutorial card's tick box
// Kept to C# 5 and plain Unity calls (Texture2D.SetPixels32, Sprite.Create), the same as Theme.Round.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Brene
{
    public static class BreneIcons
    {
        const int N = 64;
        static readonly Dictionary<string, Sprite> made = new Dictionary<string, Sprite>();

        // which icon goes with which button and which panel
        public static string ForAct(string id)
        {
            switch (id)
            {
                case "home": return "home";
                case "radial": return "ring";
                case "tools": return "tools";
                case "chat": return "phone";
                case "character": return "person";
                case "sceneflow": return "scene";
                case "glassflow": return "glasses";
                case "story": return "book";
                case "help": return "help";
                case "edit": return "edit";
                case "panels": return "layout";
                default: return null;
            }
        }
        public static string ForPanel(string id)
        {
            switch (id)
            {
                case "scene": case "sceneflow": case "pickscene": return "scene";
                case "glasses": case "glassflow": return "glasses";
                case "layout": case "vammenu": return "layout";
                case "people": case "character": return "person";
                case "chat": return "phone";
                case "story": case "laptop": case "write": case "storycard": case "storyend": case "notice": return "book";
                case "help": case "choice": return "help";
                case "dock": return "ring";
                default: return "tools";
            }
        }

        public static Sprite Get(string name)
        {
            Sprite s; if (made.TryGetValue(name, out s) && s != null) return s;
            var a = new float[N * N];
            Draw(name, a);
            var tex = new Texture2D(N, N, TextureFormat.RGBA32, false); tex.wrapMode = TextureWrapMode.Clamp;
            var px = new Color32[N * N];
            for (int i = 0; i < a.Length; i++) px[i] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(a[i])));
            tex.SetPixels32(px); tex.Apply();
            s = Sprite.Create(tex, new Rect(0, 0, N, N), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(0, 0, 0, 0));
            made[name] = s; return s;
        }

        static void Draw(string name, float[] a)
        {
            switch (name)
            {
                case "phone":
                    RBoxLine(a, 19, 5, 45, 59, 7, 4.5f); Disc(a, 32, 12, 3.2f); Seg(a, 28, 52, 36, 52, 3f); break;
                case "person":
                    Disc(a, 32, 44, 11); RBox(a, 13, 5, 51, 31, 13); break;
                case "scene":   // a clapperboard
                    RBox(a, 7, 6, 57, 38, 4); Seg(a, 9, 46, 55, 56, 9);
                    Cut(a, 20, 41, 26, 58, 3.5f); Cut(a, 33, 44, 39, 61, 3.5f); Cut(a, 46, 47, 52, 63, 3.5f); break;
                case "glasses":
                    Ring(a, 19, 30, 10, 4.5f); Ring(a, 45, 30, 10, 4.5f); Seg(a, 28, 33, 36, 33, 3.5f); Seg(a, 9, 32, 3, 42, 3.5f); Seg(a, 55, 32, 61, 42, 3.5f); break;
                case "book":
                    RBoxLine(a, 5, 11, 32, 53, 3, 4); RBoxLine(a, 32, 11, 59, 53, 3, 4); Seg(a, 32, 9, 32, 55, 3.5f);
                    Seg(a, 12, 40, 25, 40, 2.5f); Seg(a, 12, 31, 25, 31, 2.5f); Seg(a, 12, 22, 25, 22, 2.5f); Seg(a, 39, 40, 52, 40, 2.5f); Seg(a, 39, 31, 52, 31, 2.5f); Seg(a, 39, 22, 52, 22, 2.5f); break;
                case "tools":   // a grid of four
                    RBox(a, 8, 8, 28, 28, 4); RBox(a, 36, 8, 56, 28, 4); RBox(a, 8, 36, 28, 56, 4); RBox(a, 36, 36, 56, 56, 4); break;
                case "help":   // a question mark
                    Arc(a, 32, 41, 12, 6.5f, -60, 200); Seg(a, 38, 30.6f, 32, 23, 6.5f); Disc(a, 32, 10, 4.5f); break;
                case "edit":   // a pencil
                    Seg(a, 16, 16, 47, 47, 11); Seg(a, 9, 9, 15, 15, 4.5f); Cut(a, 38, 52, 52, 38, 2.5f); break;
                case "home":   // a house
                    RBox(a, 14, 6, 50, 34, 3); Seg(a, 8, 32, 32, 56, 6); Seg(a, 32, 56, 56, 32, 6); Cut(a, 32, 6, 32, 20, 5); break;
                case "ring":   // the radial menu
                    Ring(a, 32, 32, 21, 7); Disc(a, 32, 32, 5.5f); break;
                case "layout":
                    RBoxLine(a, 5, 8, 59, 56, 5, 4.5f); Seg(a, 24, 9, 24, 55, 4); Seg(a, 25, 32, 58, 32, 4); break;
                case "box":
                    RBoxLine(a, 9, 9, 55, 55, 7, 5); break;
                case "check":
                    RBoxLine(a, 9, 9, 55, 55, 7, 5); Seg(a, 18, 33, 28, 22, 6.5f); Seg(a, 28, 22, 46, 45, 6.5f); break;
                case "disc":
                    Disc(a, 32, 32, 31.5f); break;
                case "halo":
                    Ring(a, 32, 32, 26, 7); break;
                case "glow":   // soft, brightest in the middle
                    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { float d = Len(x + 0.5f - 32, y + 0.5f - 32) / 32f; float v = Mathf.Clamp01(1 - d); a[y * N + x] = v * v; }
                    break;
                default:
                    Disc(a, 32, 32, 20); break;
            }
        }

        // ---- shapes: each adds its coverage (a smooth edge half a pixel wide); Cut takes it away ----
        static float Len(float x, float y) { return Mathf.Sqrt(x * x + y * y); }
        static void Put(float[] a, int x, int y, float cover) { int i = y * N + x; if (cover > a[i]) a[i] = cover; }
        static void Disc(float[] a, float cx, float cy, float r)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) Put(a, x, y, Mathf.Clamp01(r - Len(x + 0.5f - cx, y + 0.5f - cy) + 0.5f));
        }
        static void Ring(float[] a, float cx, float cy, float r, float w)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) Put(a, x, y, Mathf.Clamp01(w / 2 - Mathf.Abs(Len(x + 0.5f - cx, y + 0.5f - cy) - r) + 0.5f));
        }
        // a ring only between two angles (degrees, 0 = right, counter-clockwise)
        static void Arc(float[] a, float cx, float cy, float r, float w, float from, float to)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
            {
                float dx = x + 0.5f - cx, dy = y + 0.5f - cy; float ang = Mathf.Atan2(dy, dx) * 57.2958f;
                if (ang < from) ang += 360; if (ang > to) continue;
                Put(a, x, y, Mathf.Clamp01(w / 2 - Mathf.Abs(Len(dx, dy) - r) + 0.5f));
            }
        }
        static float SegDist(float px, float py, float x1, float y1, float x2, float y2)
        {
            float vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy;
            float t = len2 > 0 ? Mathf.Clamp01(((px - x1) * vx + (py - y1) * vy) / len2) : 0;
            return Len(px - (x1 + t * vx), py - (y1 + t * vy));
        }
        static void Seg(float[] a, float x1, float y1, float x2, float y2, float w)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) Put(a, x, y, Mathf.Clamp01(w / 2 - SegDist(x + 0.5f, y + 0.5f, x1, y1, x2, y2) + 0.5f));
        }
        static void Cut(float[] a, float x1, float y1, float x2, float y2, float w)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
            {
                float c = Mathf.Clamp01(w / 2 - SegDist(x + 0.5f, y + 0.5f, x1, y1, x2, y2) + 0.5f); int i = y * N + x;
                a[i] = Mathf.Min(a[i], 1 - c);
            }
        }
        // signed distance to a rounded box (negative inside)
        static float BoxDist(float px, float py, float x0, float y0, float x1, float y1, float r)
        {
            float cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
            float qx = Mathf.Abs(px - cx) - hx, qy = Mathf.Abs(py - cy) - hy;
            return Len(Mathf.Max(qx, 0), Mathf.Max(qy, 0)) + Mathf.Min(Mathf.Max(qx, qy), 0) - r;
        }
        static void RBox(float[] a, float x0, float y0, float x1, float y1, float r)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) Put(a, x, y, Mathf.Clamp01(0.5f - BoxDist(x + 0.5f, y + 0.5f, x0, y0, x1, y1, r)));
        }
        static void RBoxLine(float[] a, float x0, float y0, float x1, float y1, float r, float w)
        {
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) Put(a, x, y, Mathf.Clamp01(w / 2 - Mathf.Abs(BoxDist(x + 0.5f, y + 0.5f, x0, y0, x1, y1, r)) + 0.5f));
        }
    }

    // a glowing marker floating in the room, always turned to face you: a soft glow, a bright ring (hands) and a dot.
    // Drawn as a tiny world-space canvas so it is unlit and bright against any scene; it takes no clicks.
    public class BreneGlow
    {
        readonly GameObject go; readonly Image glow, ring, dot;
        public BreneGlow(string name, bool withRing)
        {
            go = new GameObject(name);
            var c = go.AddComponent<Canvas>(); c.renderMode = RenderMode.WorldSpace; c.sortingOrder = 50;
            var rt = (RectTransform)go.transform; rt.sizeDelta = new Vector2(100, 100);
            glow = Img(rt, "glow", 100);
            ring = withRing ? Img(rt, "halo", 66) : null;
            dot = Img(rt, "disc", withRing ? 20 : 42);
            go.SetActive(false);
        }
        static Image Img(RectTransform parent, string sprite, float size)
        {
            var r = Ui.Rect(sprite, parent); r.anchorMin = r.anchorMax = new Vector2(0.5f, 0.5f); r.sizeDelta = new Vector2(size, size);
            var i = r.gameObject.AddComponent<Image>(); i.sprite = BreneIcons.Get(sprite); i.raycastTarget = false; return i;
        }
        public bool Shown { get { return go != null && go.activeSelf; } }
        public Vector3 Position { get { return go.transform.position; } }
        // at this point, facing the eye, this many metres across, in this colour
        public void Place(Vector3 at, Vector3 eye, float metres, Color c)
        {
            if (go == null) return;
            if (!go.activeSelf) go.SetActive(true);
            var t = go.transform; t.position = at;
            var d = at - eye; if (d.sqrMagnitude > 0.000001f) t.rotation = Quaternion.LookRotation(d);
            t.localScale = Vector3.one * (metres / 100f);
            glow.color = new Color(c.r, c.g, c.b, 0.5f);
            if (ring != null) ring.color = c;
            dot.color = new Color(0.5f + c.r * 0.5f, 0.5f + c.g * 0.5f, 0.5f + c.b * 0.5f, 1f);
        }
        public void Hide() { if (go != null && go.activeSelf) go.SetActive(false); }
        public void Destroy() { if (go != null) UnityEngine.Object.Destroy(go); }
    }
    // A hand in the headset, drawn the way the owner asked: just the outline of a hand. A smooth see-through hand with a glowing
    // edge (no bones, no joint dots, no laser dots), turned with the controller. VaM plugins cannot bring their own shaders, so
    // the glowing edge is painted into a picture once (from distance-to-edge maths over a palm, four fingers, a thumb and the
    // start of the forearm) and shown on a small world-space panel lying in the hand's plane; the colour tints it (pale cyan,
    // warm gold when pressing). Like the headset's own hands it fades out up the forearm: full at the knuckles, gone about
    // 7.5 cm behind the wrist (Brenai's smoothstep(-0.075, 0.03) along the hand).
    // the hands in the headset: a solid glowing hand at each controller, built from rounded pieces (palm, four fingers, thumb,
    // wrist), so it reads as a real 3D hand from every angle. The index fingertip sits on the poke point; the back of the hand faces
    // the controller's top, fingers point where the controller points. Unlit and slightly see-through; no shadows, no colliders.
    public class BreneHand
    {
        readonly GameObject go; readonly Material mat; readonly bool left;
        public BreneHand(string name, bool left)
        {
            this.left = left;
            go = new GameObject(name);
            mat = MakeMat();
            float sx = left ? -1f : 1f;   // a left hand is the right one mirrored (by placing the pieces, not by scaling)
            // all in metres, index fingertip at the origin, x across the hand (toward the little finger), y up (the back), z along the fingers
            Piece(go.transform, PrimitiveType.Sphere, new Vector3(0.021f * sx, -0.010f, -0.124f), new Vector3(0.064f, 0.026f, 0.100f), Quaternion.identity);   // palm
            Bone(go.transform, new Vector3(0.021f * sx, -0.010f, -0.172f), new Vector3(0.021f * sx, -0.012f, -0.215f), 0.024f);                            // wrist
            // fingers 1-4 (index to little) and the thumb (0): each a pivot at its base and one at its middle, named so a finger
            // tracker (the BreneFingers plugin) can bend them: "Finger<n>" and "Finger<n>/Mid", turned about their x axis
            Finger(1, sx, 0.000f, -0.076f, 0.000f, 0.0080f);
            Finger(2, sx, 0.0175f, -0.076f, 0.006f, 0.0085f);
            Finger(3, sx, 0.0345f, -0.078f, -0.003f, 0.0080f);
            Finger(4, sx, 0.0495f, -0.083f, -0.026f, 0.0070f);
            var th = Pivot(go.transform, "Finger0", new Vector3(-0.004f * sx, -0.016f, -0.160f), Quaternion.Euler(0, -35f * sx, 0));
            Bone(th, Vector3.zero, new Vector3(0, 0, 0.040f), 0.0105f);
            var tm = Pivot(th, "Mid", new Vector3(0, 0, 0.040f), Quaternion.identity);
            Bone(tm, Vector3.zero, new Vector3(0, 0, 0.030f), 0.0090f);
            go.SetActive(false);
        }
        // a finger straight along z from its knuckle (z0) to its tip (z1), in two parts with a pivot at the knuckle and the middle
        void Finger(int n, float sx, float x, float z0, float z1, float r)
        {
            float len = z1 - r - z0, a = len * 0.55f;
            var k = Pivot(go.transform, "Finger" + n, new Vector3(x * sx, -0.004f, z0), Quaternion.identity);
            Bone(k, Vector3.zero, new Vector3(0, 0, a), r * 1.1f);
            var m = Pivot(k, "Mid", new Vector3(0, 0, a), Quaternion.identity);
            Bone(m, Vector3.zero, new Vector3(0, 0, len - a), r);
        }
        static Transform Pivot(Transform parent, string name, Vector3 pos, Quaternion rot)
        {
            var g = new GameObject(name); g.transform.SetParent(parent, false); g.transform.localPosition = pos; g.transform.localRotation = rot; return g.transform;
        }
        // a rounded rod from a to b (in parent's space), radius r
        void Bone(Transform parent, Vector3 a, Vector3 b, float r)
        {
            var d = b - a; float len = d.magnitude;
            Piece(parent, PrimitiveType.Capsule, (a + b) * 0.5f, new Vector3(2 * r, (len + 2 * r) * 0.5f, 2 * r), Quaternion.FromToRotation(Vector3.up, d));
        }
        void Piece(Transform parent, PrimitiveType kind, Vector3 pos, Vector3 size, Quaternion rot)
        {
            var p = GameObject.CreatePrimitive(kind); p.name = "Piece";
            var col = p.GetComponent<Collider>(); if (col != null) { col.enabled = false; UnityEngine.Object.Destroy(col); }   // never bumps anything in the scene
            var ren = p.GetComponent<Renderer>(); if (mat != null) ren.sharedMaterial = mat; ren.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; ren.receiveShadows = false;
            p.transform.SetParent(parent, false); p.transform.localPosition = pos; p.transform.localRotation = rot; p.transform.localScale = size;
        }
        // an unlit, see-through material: a shader found by name if this VaM build has it, else a copy of the UI's own material
        // (always there: every panel uses it). Which one was used goes to output_log.txt once.
        static bool told;
        static Material MakeMat()
        {
            Material m = null; string used = "";
            foreach (var n in new string[] { "Sprites/Default", "UI/Default", "Unlit/Color", "Legacy Shaders/Transparent/Diffuse", "Standard" })
            {
                var sh = Shader.Find(n); if (sh != null) { m = new Material(sh); used = n; break; }
            }
            if (m == null) { var ui = Canvas.GetDefaultCanvasMaterial(); if (ui != null) { m = new Material(ui); used = "canvas default"; } }
            if (!told) { told = true; UnityEngine.Debug.Log("Brene hands: material " + (m == null ? "none found" : used)); }
            return m;
        }

        // tip = the poke point (index fingertip); rot = the controller's rotation (forward = where it points, up = its top)
        public void Place(Vector3 tip, Quaternion rot, Color c)
        {
            if (go == null) return;
            if (!go.activeSelf) go.SetActive(true);
            go.transform.position = tip; go.transform.rotation = rot;
            if (mat != null) mat.color = new Color(c.r, c.g, c.b, Mathf.Min(c.a, 0.8f));
        }
        public void Hide() { if (go != null && go.activeSelf) go.SetActive(false); }
        public void Destroy() { if (go != null) UnityEngine.Object.Destroy(go); if (mat != null) UnityEngine.Object.Destroy(mat); }
    }
}
