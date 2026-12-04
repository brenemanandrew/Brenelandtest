// Brene for Virt-a-Mate: each of the cast dresses for where the story is.
//   Saving    dress her in VaM as you like (any clothing you have), then in Brene's plugin settings press
//             "Save her clothes for this place" (or "... at night"). It keeps the list of clothing items she has on,
//             for whoever the Phone is talking to and the story place right now. "Save as her everyday clothes" is the
//             fallback for places with nothing saved. Stored with the scene (save the scene to keep it).
//   Changing  when the story moves to another place, or night falls, everyone in the cast with a body is dressed
//             from their list: night at this place, else this place, else everyday. No list at all: left as they are.
// Part of BreneMain.
using System;
using System.Collections.Generic;
using UnityEngine;
using SimpleJSON;

namespace Brene
{
    public partial class BreneMain
    {
        JSONStorableString outfits; JSONStorableBool outfitsOn;
        string dressedFor = "";

        void InitOutfits()
        {
            outfits = new JSONStorableString("Outfits", "{}", (string v) => { dressedFor = ""; }); RegisterString(outfits);
            outfitsOn = new JSONStorableBool("Dress the cast for each place", true, (bool v) => { dressedFor = ""; }); RegisterBool(outfitsOn); CreateToggle(outfitsOn);
            CreateButton("Save her clothes for this place").button.onClick.AddListener(() => SaveOutfit(false, false));
            CreateButton("Save her clothes for this place at night").button.onClick.AddListener(() => SaveOutfit(true, false));
            CreateButton("Save as her everyday clothes").button.onClick.AddListener(() => SaveOutfit(false, true));
        }

        static DAZCharacterSelector Geo(Atom body) { return body != null ? body.GetStorableByID("geometry") as DAZCharacterSelector : null; }
        bool Night() { return storyState != null && storyState["time"] != null && storyState["time"].Value == "night"; }

        void SaveOutfit(bool night, bool everyday)
        {
            var who = talkTo; var body = BodyOf(who); var geo = Geo(body);
            if (geo == null || geo.clothingItems == null) { Line("<i>Give " + Nice(who) + " a body first (Phone, Pick her body), dress her, then save.</i>"); return; }
            if (!everyday && storyPlace == "") { Line("<i>The story has no place yet. Start or continue the story first, or save her everyday clothes.</i>"); return; }
            var on = new JSONArray(); int n = 0;
            foreach (var it in geo.clothingItems) if (it != null && it.active) { on.Add(it.uid); n++; }
            JSONClass all = null; try { all = JSON.Parse(outfits.val) as JSONClass; } catch (Exception) { }
            if (all == null) all = new JSONClass();
            var mine = all[who] as JSONClass; if (mine == null) { mine = new JSONClass(); all[who] = mine; }
            var key = everyday ? "everyday" : storyPlace + (night ? "@night" : "");
            mine[key] = on; outfits.val = all.ToString(); dressedFor = "";   // (dressed again from the lists: she keeps what she has on)
            Line("<i>Saved " + n + " clothing item" + (n == 1 ? "" : "s") + " as " + Nice(who) + "'s " + (everyday ? "everyday clothes" : (night ? "night clothes at " : "clothes at ") + PlaceName(storyPlace)) + ". Save the scene to keep it.</i>");
        }

        // every frame (cheap): when the place or night changes, dress everyone once
        void TickOutfits()
        {
            if (outfitsOn == null || !outfitsOn.val || storyPlace == "") return;
            var want = storyPlace + (Night() ? "@night" : "");
            if (want == dressedFor) return;
            dressedFor = want;
            JSONClass all = null; try { all = JSON.Parse(outfits.val) as JSONClass; } catch (Exception) { }
            if (all == null) return;
            foreach (var w in CAST)
            {
                var mine = all[w] as JSONClass; if (mine == null) continue;
                JSONArray list = null;
                foreach (var k in new string[] { want, storyPlace, "everyday" }) { var a = mine[k] as JSONArray; if (a != null) { list = a; break; } }
                if (list == null) continue;
                try { Dress(BodyOf(w), list); } catch (Exception e) { FrameError("outfit", e); }
            }
        }
        void Dress(Atom body, JSONArray list)
        {
            var geo = Geo(body); if (geo == null || geo.clothingItems == null) return;
            var keep = new HashSet<string>(); for (int i = 0; i < list.Count; i++) keep.Add(list[i].Value);
            foreach (var it in geo.clothingItems)
            {
                if (it == null) continue; bool on = keep.Contains(it.uid);
                if (it.active != on) geo.SetActiveClothingItem(it, on);
            }
        }
    }
}
