// BreneFingers (way A): moves the fingers of Brene's 3D hands in the headset from SteamVR's finger tracking (the skeleton actions
// VaM's SteamVR input has), through the SteamVR plugin's own classes. Add it as a second Session plugin next to Brene.
// If VaM shows a red error for this file, remove it and try BreneFingersB.cs, then BreneFingersC.cs: each asks SteamVR another way.
using System;
using UnityEngine;
using Valve.VR;

namespace BreneFingersA
{
    public class BreneFingersA : MVRScript
    {
        SteamVR_Action_Skeleton L, R; float nextFind;
        public override void Init() { Note("way A loaded"); }
        void FindActions()
        {
            nextFind = Time.realtimeSinceStartup + 5f; var names = "";
            var all = SteamVR_Input.actionsSkeleton; if (all == null) { Note("no skeleton actions in VaM's SteamVR input"); return; }
            foreach (var a in all)
            {
                if (a == null) continue; var n = a.GetShortName(); names += n + " ";
                var low = n.ToLowerInvariant(); if (low.Contains("left")) L = a; else if (low.Contains("right")) R = a;
            }
            Note("skeleton actions: " + names + (L == null ? "(no left)" : "") + (R == null ? "(no right)" : ""));
        }
        void LateUpdate()
        {
            try
            {
                if ((L == null || R == null) && Time.realtimeSinceStartup > nextFind) FindActions();
                if (L != null) Bend("Brene hand 0", L.fingerCurls, lastL);
                if (R != null) Bend("Brene hand 1", R.fingerCurls, lastR);
                if (good++ == 300) Note("fingers L " + Show(lastL) + " R " + Show(lastR));
            }
            catch (Exception e) { if (Time.realtimeSinceStartup > nextLog) { nextLog = Time.realtimeSinceStartup + 30f; Note("failed: " + e.Message); } }
        }
        static string Show(float[] c) { var s = ""; foreach (var f in c) s += f.ToString("0.00") + " "; return s; }

        // bend Brene's 3D hands ("Brene hand 0" left, "Brene hand 1" right): curls 0 thumb .. 4 little, 0 open .. 1 closed
        float[] lastL = new float[5], lastR = new float[5]; float nextLog; int good;
        void Bend(string hand, float[] c, float[] last)
        {
            var h = GameObject.Find(hand); if (h == null || c == null || c.Length < 5) return;
            for (int i = 0; i < 5; i++)
            {
                last[i] = Mathf.Lerp(last[i], Mathf.Clamp01(c[i]), 0.5f);   // a little smoothing
                var k = h.transform.Find("Finger" + i); if (k == null) continue; var m = k.Find("Mid");
                if (i == 0)
                {
                    bool left = hand.EndsWith("0");
                    k.localRotation = Quaternion.Euler(last[i] * 25f, (left ? 35f : -35f) * (1f - last[i] * 0.6f), 0);
                    if (m != null) m.localRotation = Quaternion.Euler(last[i] * 45f, 0, 0);
                }
                else
                {
                    k.localRotation = Quaternion.Euler(last[i] * 70f, 0, 0);
                    if (m != null) m.localRotation = Quaternion.Euler(last[i] * 95f, 0, 0);
                }
            }
        }
        void Note(string s) { UnityEngine.Debug.Log("BreneFingers: " + s); }
    }
}
