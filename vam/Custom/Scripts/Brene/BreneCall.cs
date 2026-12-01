// Brene for Virt-a-Mate: a call with someone who has a body in the scene looks like a phone video chat.
//   Pose         she holds her phone up in front of her face (one hand), the other arm relaxed, head turned to the phone.
//                "Save her pose as the call pose" keeps your own version of it (stored with the scene, relative to her hips).
//   Picture      a small camera sits at her phone and looks at her face; the call screen shows it live (no letter placeholder).
//   Light        a soft light at the phone, like a screen lighting her face.
//   Afterwards   her controllers go back exactly where they were, and the camera and light are removed.
//   T-pose       a body left in the T-pose (arms straight out) gets its arms lowered once, when it becomes part of the cast.
// Part of BreneMain. Nothing here is needed for calls without a body (Margo): those keep the selfie or the initial.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using SimpleJSON;

namespace Brene
{
    public partial class BreneMain
    {
        static readonly string[] POSE_CTRLS = { "headControl", "neckControl", "chestControl", "rHandControl", "lHandControl", "rElbowControl", "lElbowControl" };
        class Held { public FreeControllerV3 fc; public Vector3 pos; public Quaternion rot; public FreeControllerV3.PositionState ps; public FreeControllerV3.RotationState rs; }
        JSONStorableBool callPoseOn, fixTPose; JSONStorableString callPose; JSONStorableFloat handTurn, viewAim;
        List<Held> callHeld = new List<Held>();
        Atom callBody; Transform callEyeL, callEyeR; Camera callCam; RenderTexture callRt; Light callLight; string callLookWas;
        HashSet<string> tposeChecked = new HashSet<string>();

        void InitCall()
        {
            callPoseOn = new JSONStorableBool("Video-chat pose on calls", true, (bool v) => { }); RegisterBool(callPoseOn); CreateToggle(callPoseOn);
            fixTPose = new JSONStorableBool("Lower arms of a T-posed body", true, (bool v) => { }); RegisterBool(fixTPose); CreateToggle(fixTPose);
            callPose = new JSONStorableString("Call pose", "", (string v) => { }); RegisterString(callPose);
            // the phone hand's turn: VaM bodies differ, so it can be turned live during a call until the palm faces her
            handTurn = new JSONStorableFloat("Phone hand turn (degrees)", 0f, (float v) => { if (callBody != null && callPose.val == "") PhoneHand(callBody); }, -180f, 180f);
            RegisterFloat(handTurn); CreateSlider(handTurn);
            viewAim = new JSONStorableFloat("Call view height (m)", 0f, (float v) => { }, -0.3f, 0.3f); RegisterFloat(viewAim); CreateSlider(viewAim);
            CreateButton("Save her pose as the call pose").button.onClick.AddListener(SaveCallPose);
            CreateButton("Back to the built-in call pose").button.onClick.AddListener(() => callPose.val = "");
        }

        // ---- her frame: where she faces, from her shoulders (does not depend on how a controller is turned) ----
        static FreeControllerV3 Fc(Atom body, string name)
        {
            if (body == null || body.freeControllers == null) return null;
            foreach (var fc in body.freeControllers) if (fc != null && fc.name == name) return fc;
            return null;
        }
        static Vector3 P(Atom body, string name) { var t = Vam.Ctrl(Fc(body, name)); return t != null ? t.position : Vector3.zero; }
        static bool Frame(Atom body, out Vector3 head, out Vector3 fwd, out Vector3 right)
        {
            head = P(body, "headControl"); fwd = Vector3.forward; right = Vector3.right;
            if (Fc(body, "headControl") == null) return false;
            var r = P(body, "rShoulderControl") - P(body, "lShoulderControl");
            if (Fc(body, "rShoulderControl") == null || r.sqrMagnitude < 0.0001f) r = P(body, "rThighControl") - P(body, "lThighControl");
            r.y = 0; if (r.sqrMagnitude < 0.0001f) r = body.mainController != null ? body.mainController.transform.right : Vector3.right;
            right = r.normalized; fwd = Vector3.Cross(right, Vector3.up).normalized;
            return true;
        }

        // ---- holding and giving back her controllers ----
        void Hold(FreeControllerV3 fc)
        {
            if (fc == null) return; foreach (var h in callHeld) if (h.fc == fc) return;
            var t = Vam.Ctrl(fc);
            callHeld.Add(new Held { fc = fc, pos = t.position, rot = t.rotation, ps = fc.currentPositionState, rs = fc.currentRotationState });
        }
        void Place(Atom body, string name, Vector3 pos, Quaternion? rot)
        {
            var fc = Fc(body, name); if (fc == null) return; Hold(fc);
            var t = Vam.Ctrl(fc);
            fc.currentPositionState = FreeControllerV3.PositionState.On; t.position = pos;
            if (rot.HasValue) { fc.currentRotationState = FreeControllerV3.RotationState.On; t.rotation = rot.Value; }
        }
        void GiveBack()
        {
            foreach (var h in callHeld)
            {
                if (h.fc == null) continue;
                try { var t = Vam.Ctrl(h.fc); t.position = h.pos; t.rotation = h.rot; h.fc.currentPositionState = h.ps; h.fc.currentRotationState = h.rs; } catch (Exception) { }
            }
            callHeld.Clear();
        }

        // ---- the pose ----
        void PoseForCall(Atom body)
        {
            Vector3 head, f, r; if (!Frame(body, out head, out f, out r)) return;
            var hip = Vam.Ctrl(Fc(body, "hipControl"));
            JSONClass saved = null; if (callPose.val != "") { try { saved = JSON.Parse(callPose.val) as JSONClass; } catch (Exception) { } }
            if (saved != null && hip != null)
            {
                foreach (var name in POSE_CTRLS)
                {
                    var c = saved[name]; if (c == null || c["px"] == null) continue;
                    var lp = new Vector3(c["px"].AsFloat, c["py"].AsFloat, c["pz"].AsFloat);
                    var lr = new Quaternion(c["rx"].AsFloat, c["ry"].AsFloat, c["rz"].AsFloat, c["rw"].AsFloat);
                    Place(body, name, hip.TransformPoint(lp), hip.rotation * lr);
                }
                return;
            }
            // built-in: phone in the right hand, a forearm's length in front of her face and a little low, elbow tucked in
            var up = Vector3.up;
            var rs = P(body, "rShoulderControl"); var ls = P(body, "lShoulderControl");
            if (Fc(body, "rShoulderControl") == null) { rs = head - up * 0.22f + r * 0.17f; ls = head - up * 0.22f - r * 0.17f; }
            var phone = head + f * 0.40f + r * 0.04f - up * 0.20f;
            Place(body, "rHandControl", phone, null); PhoneHand(body);
            Place(body, "rElbowControl", rs - up * 0.26f + f * 0.14f + r * 0.06f, null);
            Place(body, "lHandControl", ls - up * 0.58f + f * 0.06f - r * 0.04f, null);
            Place(body, "lElbowControl", ls - up * 0.29f - r * 0.03f, null);
            // head: turned from straight ahead toward the phone, keeping its own tilt
            var hc = Fc(body, "headControl");
            if (hc != null) { var ht = Vam.Ctrl(hc); Place(body, "headControl", ht.position, Quaternion.FromToRotation(f, (phone - head).normalized) * ht.rotation); }
        }
        // the phone hand: fingers up, palm toward her face (from VaM's T-pose hand, palm down with the fingers out to her right)
        void PhoneHand(Atom body)
        {
            Vector3 head, f, r; if (!Frame(body, out head, out f, out r)) return;
            var fc = Fc(body, "rHandControl"); if (fc == null) return; Hold(fc);
            var b = Quaternion.LookRotation(f, Vector3.up);
            var rot = Quaternion.AngleAxis(handTurn.val, Vector3.up) * b * Quaternion.LookRotation(Vector3.right, Vector3.forward) * Quaternion.Euler(-15f, 0, 0);
            fc.currentRotationState = FreeControllerV3.RotationState.On; Vam.Ctrl(fc).rotation = rot;
        }
        void SaveCallPose()
        {
            var body = BodyOf(talkTo); if (body == null) body = Body();
            var hip = body != null ? Vam.Ctrl(Fc(body, "hipControl")) : null;
            if (hip == null) { Line("<i>Give " + Nice(talkTo) + " a body first, pose her holding a phone to her face, then save.</i>"); return; }
            var j = new JSONClass();
            foreach (var name in POSE_CTRLS)
            {
                var t = Vam.Ctrl(Fc(body, name)); if (t == null) continue;
                var lp = hip.InverseTransformPoint(t.position); var lr = Quaternion.Inverse(hip.rotation) * t.rotation;
                var c = new JSONClass();
                c["px"].AsFloat = lp.x; c["py"].AsFloat = lp.y; c["pz"].AsFloat = lp.z;
                c["rx"].AsFloat = lr.x; c["ry"].AsFloat = lr.y; c["rz"].AsFloat = lr.z; c["rw"].AsFloat = lr.w;
                j[name] = c;
            }
            callPose.val = j.ToString();
            Line("<i>Saved. Calls now use this pose (save the scene to keep it).</i>");
        }

        // ---- the call starts and ends ----
        // true when the call shows her live
        bool StartVideo(string who)
        {
            StopVideo();
            var body = BodyOf(who);
            // Wizra with no body picked yet (a reload forgets it unless the scene was saved) and one person in the scene: that is her
            if (body == null && who == "wizra") { var people = Atoms("Person"); if (people.Count == 1) { MakeWizra(people[0]); body = people[0]; ShowBody(); } }
            if (body == null || Fc(body, "headControl") == null) return false;
            callBody = body; callEyeL = null; callEyeR = null;
            foreach (var t in body.GetComponentsInChildren<Transform>(true)) { if (t == null) continue; if (t.name == "lEye") callEyeL = t; else if (t.name == "rEye") callEyeR = t; }
            try { if (callPoseOn.val) PoseForCall(body); } catch (Exception e) { FrameError("call pose", e); }
            // eyes on the phone, not on you, while she is on the call
            try { var eyes = body.GetStorableByID("Eyes"); var look = eyes != null ? eyes.GetStringChooserJSONParam("lookMode") : null; if (look != null) { callLookWas = look.val; look.val = "None"; } } catch (Exception) { }
            var size = callFace.rectTransform.rect.size; float aspect = size.x > 1 && size.y > 1 ? size.x / size.y : 0.75f;
            callRt = new RenderTexture(512, Mathf.Clamp(Mathf.RoundToInt(512 / aspect), 256, 1024), 24); callRt.name = "Brene call";
            var go = new GameObject("Brene call camera"); callCam = go.AddComponent<Camera>();
            var main = Vam.MonitorCam(); if (main != null) { callCam.CopyFrom(main); int ui = LayerMask.NameToLayer("UI"); callCam.cullingMask = ui >= 0 ? main.cullingMask & ~(1 << ui) : main.cullingMask; callCam.backgroundColor = main.backgroundColor; }
            callCam.enabled = true; callCam.targetTexture = callRt; callCam.ResetProjectionMatrix(); callCam.ResetWorldToCameraMatrix(); callCam.aspect = (float)callRt.width / callRt.height; callCam.fieldOfView = 46; callCam.nearClipPlane = 0.06f; callCam.farClipPlane = 60; callCam.depth = -20;
            callCam.clearFlags = CameraClearFlags.Skybox; callCam.stereoTargetEye = StereoTargetEyeMask.None;
            var lg = new GameObject("Brene call light"); lg.transform.SetParent(go.transform, false); lg.transform.localPosition = new Vector3(0, 0.04f, 0);
            callLight = lg.AddComponent<Light>(); callLight.type = LightType.Point; callLight.range = 1.1f; callLight.intensity = 0.9f;
            callLight.color = new Color(1f, 0.95f, 0.9f); callLight.shadows = LightShadows.None; callLight.renderMode = LightRenderMode.ForcePixel;
            TickVideo();
            callFace.texture = callRt; callFace.color = Color.white; callInitial.text = "";
            return true;
        }
        void StopVideo()
        {
            if (callCam != null) { callCam.targetTexture = null; Destroy(callCam.gameObject); }
            if (callRt != null) { callRt.Release(); Destroy(callRt); }
            callCam = null; callRt = null; callLight = null;
            if (callBody != null)
            {
                try { var eyes = callBody.GetStorableByID("Eyes"); var look = eyes != null ? eyes.GetStringChooserJSONParam("lookMode") : null; if (look != null && callLookWas != null) look.val = callLookWas; } catch (Exception) { }
            }
            GiveBack(); callBody = null; callLookWas = null;
        }
        // every frame of the call: the camera sits at her phone and looks at her face
        void TickVideo()
        {
            if (callCam == null) return;
            if (callBody == null || callWho == "") { StopVideo(); return; }
            Vector3 head, f, r; if (!Frame(callBody, out head, out f, out r)) return;
            var eyes = callEyeL != null && callEyeR != null ? (callEyeL.position + callEyeR.position) * 0.5f : head + Vector3.up * 0.02f;
            var face = eyes - Vector3.up * 0.03f + Vector3.up * viewAim.val;
            // the hand nearest the spot in front of her face holds the phone
            var spot = head + f * 0.40f - Vector3.up * 0.20f; Vector3 phone = spot;
            var rh = Fc(callBody, "rHandControl"); var lh = Fc(callBody, "lHandControl");
            float best = 0.25f;
            foreach (var h in new[] { rh, lh }) { if (h == null) continue; var p = Vam.Ctrl(h).position; float d = Vector3.Distance(p, spot); if (d < best) { best = d; phone = p; } }
            // a touch toward her from the hand, so the camera is the phone's screen and not inside her fingers
            var pos = phone + Vector3.up * 0.10f + (face - phone).normalized * 0.04f;
            if (Vector3.Distance(pos, face) < 0.28f) pos = face + (pos - face).normalized * 0.22f;
            callCam.transform.position = pos; callCam.transform.rotation = Quaternion.LookRotation(face - pos, Vector3.up);
        }

        // ---- a body left in the T-pose: arms down, once per body ----
        void CheckTPose()
        {
            if (fixTPose == null || !fixTPose.val) return;
            foreach (var w in CAST)
            {
                var body = BodyOf(w); if (body == null || body == callBody || tposeChecked.Contains(body.uid)) continue;
                tposeChecked.Add(body.uid);
                Vector3 head, f, r; if (!Frame(body, out head, out f, out r)) continue;
                var rs = P(body, "rShoulderControl"); var ls = P(body, "lShoulderControl"); var rh = P(body, "rHandControl"); var lh = P(body, "lHandControl");
                if (Fc(body, "rHandControl") == null || Fc(body, "rShoulderControl") == null) continue;
                // T-pose: both hands about level with the shoulders and far out to the sides
                bool t = Mathf.Abs(rh.y - rs.y) < 0.15f && Mathf.Abs(lh.y - ls.y) < 0.15f && Vector3.Distance(rh, lh) > Vector3.Distance(rs, ls) + 0.8f;
                if (!t) continue;
                foreach (var side in new[] { "r", "l" })
                {
                    var s = side == "r" ? rs : ls; float k = side == "r" ? 1 : -1;
                    var hand = Fc(body, side + "HandControl"); var elbow = Fc(body, side + "ElbowControl");
                    if (hand != null) { hand.currentPositionState = FreeControllerV3.PositionState.On; Vam.Ctrl(hand).position = s - Vector3.up * 0.58f + f * 0.03f + r * (0.06f * k); }
                    if (elbow != null && elbow.currentPositionState == FreeControllerV3.PositionState.On) Vam.Ctrl(elbow).position = s - Vector3.up * 0.29f + r * (0.02f * k);
                }
            }
        }

        // ---- her words on the phone: *actions* show on her face, not as text ----
        static string Spoken(string reply)
        {
            var sb = new System.Text.StringBuilder(); bool inside = false;
            foreach (var ch in reply ?? "") { if (ch == '*') { inside = !inside; continue; } if (!inside) sb.Append(ch); }
            var s = System.Text.RegularExpressions.Regex.Replace(sb.ToString(), @"\s+", " ").Trim();
            // the model sometimes starts with a stray colon or wraps the whole line in quotes: ': "Hey..."'
            s = s.TrimStart(':', ' ');
            if (s.Length > 1 && s[0] == '"' && s.IndexOf('"', 1) == s.Length - 1) s = s.Substring(1, s.Length - 2).Trim();
            else if (s.Length > 0 && s[0] == '"' && s.IndexOf('"', 1) < 0) s = s.Substring(1).Trim();
            if (s == "") { var a = ActionsOf(reply).Trim(); if (a != "") return "<i>(" + Esc(System.Text.RegularExpressions.Regex.Replace(a, @"\s+", " ")) + ")</i>"; }
            return Esc(s);
        }
    }
}
