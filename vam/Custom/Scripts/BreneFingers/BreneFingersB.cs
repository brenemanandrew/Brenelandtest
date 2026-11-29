// BreneFingers (way B): moves the fingers of Brene's 3D hands from SteamVR's finger tracking, asking OpenVR
// directly (newer SteamVR). Add it as a second Session plugin next to Brene. Use only one BreneFingers file at a time.
using System;
using UnityEngine;
using Valve.VR;

namespace BreneFingersB
{
    public class BreneFingersB : MVRScript
    {
        static readonly string[] LEFT = new string[] { "/actions/default/in/SkeletonLeftHand", "/actions/default/in/skeletonlefthand", "/actions/main/in/SkeletonLeftHand", "/actions/vam/in/SkeletonLeftHand" };
        static readonly string[] RIGHT = new string[] { "/actions/default/in/SkeletonRightHand", "/actions/default/in/skeletonrighthand", "/actions/main/in/SkeletonRightHand", "/actions/vam/in/SkeletonRightHand" };
        ulong hL, hR; int whichL = -1, whichR = -1; float nextTry;
        float[] cL = new float[5], cR = new float[5];
        public override void Init() { Note("way B loaded"); }
        bool Read(ulong h, float[] c)
        {
            if (h == 0 || OpenVR.Input == null) return false;
            var d = new VRSkeletalSummaryData_t();
            var err = OpenVR.Input.GetSkeletalSummaryData(h, EVRSummaryType.FromDevice, ref d);
            if (err != EVRInputError.None) return false;
            c[0] = d.flFingerCurl0; c[1] = d.flFingerCurl1; c[2] = d.flFingerCurl2; c[3] = d.flFingerCurl3; c[4] = d.flFingerCurl4;
            return true;
        }
        int Pick(string[] names, ref ulong h)
        {
            for (int i = 0; i < names.Length; i++)
            {
                ulong t = 0; if (OpenVR.Input.GetActionHandle(names[i], ref t) != EVRInputError.None || t == 0) continue;
                var tmp = new float[5]; if (Read(t, tmp)) { h = t; return i; }
            }
            return -1;
        }
        void LateUpdate()
        {
            try
            {
                if ((whichL < 0 || whichR < 0) && Time.realtimeSinceStartup > nextTry && OpenVR.Input != null)
                {
                    nextTry = Time.realtimeSinceStartup + 5f;
                    if (whichL < 0) whichL = Pick(LEFT, ref hL); if (whichR < 0) whichR = Pick(RIGHT, ref hR);
                    Note("left " + (whichL < 0 ? "not found" : LEFT[whichL]) + ", right " + (whichR < 0 ? "not found" : RIGHT[whichR]));
                }
                if (whichL >= 0 && Read(hL, cL)) Bend("Brene hand 0", cL, lastL);
                if (whichR >= 0 && Read(hR, cR)) Bend("Brene hand 1", cR, lastR);
            }
            catch (Exception e) { if (Time.realtimeSinceStartup > nextLog) { nextLog = Time.realtimeSinceStartup + 30f; Note("failed: " + e.Message); } }
        }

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
