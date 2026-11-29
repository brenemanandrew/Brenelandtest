// Brene for Virt-a-Mate: the Library inside VaM. Lists scenes, looks, poses, skins, hair and clothing from this computer's VaM
// folder (loose files and every .var package) through VaM's own file access, so the Character and Scene flows fill even when the
// relay runs on another computer (Tailscale). Pictures are the .jpg VaM saves beside each preset, read the same way.
// The scan runs a few folders per frame so VaM never stalls; it starts a few seconds after Brene and again on "rescan".
using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using MVR.FileManagementSecure;

namespace Brene
{
    public class LibItem { public string kind, name, path, thumb, low; }

    public static class Lib
    {
        // where each kind lives, the same inside a package (Author.Name.1:/Custom/...) as in the VaM folder
        static readonly string[] KINDS = new string[] { "scene", "look", "pose", "skin", "hair", "clothing" };
        static readonly string[] DIRS = new string[] { "Saves/scene", "Custom/Atom/Person/Appearance", "Custom/Atom/Person/Pose", "Custom/Atom/Person/Skin", "Custom/Atom/Person/Hair", "Custom/Atom/Person/Clothing" };
        static readonly string[] EXTS = new string[] { ".json", ".vap", ".vap", ".vap", ".vap", ".vap" };

        public static readonly List<LibItem> Items = new List<LibItem>();
        public static bool Scanning, Scanned; public static int Packages, PackageFails;
        static List<LibItem> fresh;

        public static IEnumerator Scan()
        {
            if (Scanning) yield break;
            Scanning = true; fresh = new List<LibItem>(); Packages = 0; PackageFails = 0;
            float t0 = Time.realtimeSinceStartup;
            // loose files
            for (int k = 0; k < KINDS.Length; k++) { Walk(DIRS[k], k, 0); yield return null; }
            // packages: every .var under AddonPackages (and its sub-folders)
            var vars = new List<string>(); VarFiles("AddonPackages", vars, 0);
            int step = 0;
            foreach (var v in vars)
            {
                var file = v.Replace('\\', '/'); var slash = file.LastIndexOf('/'); var uid = file.Substring(slash + 1);
                if (uid.EndsWith(".var")) uid = uid.Substring(0, uid.Length - 4);
                Packages++;
                bool any = false;
                for (int k = 0; k < KINDS.Length; k++) { try { if (Walk(uid + ":/" + DIRS[k], k, 0)) any = true; } catch (Exception) { PackageFails++; } }
                if (++step % 8 == 0) yield return null;
            }
            Items.Clear(); Items.AddRange(fresh); fresh = null;
            Items.Sort((a, b) => string.Compare(a.name, b.name, StringComparison.OrdinalIgnoreCase));
            Scanning = false; Scanned = true;
            UnityEngine.Debug.Log("Brene library: " + Items.Count + " items from " + Packages + " packages in " + (Time.realtimeSinceStartup - t0).ToString("0.0") + " s" + (PackageFails > 0 ? " (" + PackageFails + " package folders could not be read)" : ""));
        }

        static void VarFiles(string dir, List<string> into, int depth)
        {
            if (depth > 4) return;
            try { var fs = FileManagerSecure.GetFiles(dir, "*.var"); if (fs != null) into.AddRange(fs); } catch (Exception) { }
            try { var ds = FileManagerSecure.GetDirectories(dir, null); if (ds != null) foreach (var d in ds) VarFiles(d, into, depth + 1); } catch (Exception) { }
        }

        // one folder and its sub-folders; true when anything was found
        static bool Walk(string dir, int k, int depth)
        {
            if (depth > 3 || !FileManagerSecure.DirectoryExists(dir)) return false;
            bool any = false;
            string[] fs = null; try { fs = FileManagerSecure.GetFiles(dir, "*" + EXTS[k]); } catch (Exception) { }
            if (fs != null) foreach (var f in fs)
            {
                var p = f.Replace('\\', '/'); var slash = p.LastIndexOf('/'); var name = p.Substring(slash + 1);
                name = name.Substring(0, name.Length - EXTS[k].Length);
                if (name.StartsWith("Preset_", StringComparison.OrdinalIgnoreCase)) name = name.Substring(7);
                name = name.Replace('_', ' ');
                var jpg = p.Substring(0, p.Length - EXTS[k].Length) + ".jpg";
                fresh.Add(new LibItem { kind = KINDS[k], name = name, path = p, thumb = jpg, low = name.ToLowerInvariant() });
                any = true;
            }
            string[] ds = null; try { ds = FileManagerSecure.GetDirectories(dir, null); } catch (Exception) { }
            if (ds != null) foreach (var d in ds) if (Walk(d.Replace('\\', '/'), k, depth + 1)) any = true;
            return any;
        }

        // up to limit items of one kind whose name holds every word of q; total = how many matched in all
        public static List<LibItem> Find(string kind, string q, int limit, out int total)
        {
            var words = (q ?? "").ToLowerInvariant().Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            var list = new List<LibItem>(); total = 0;
            foreach (var it in Items)
            {
                if (it.kind != kind) continue;
                bool all = true; foreach (var w in words) if (!it.low.Contains(w)) { all = false; break; }
                if (!all) continue;
                total++; if (list.Count < limit) list.Add(it);
            }
            return list;
        }

        // the pictures, a few per frame; a missing .jpg leaves the tile's name showing
        public static IEnumerator Thumbs(List<RawImage> tiles, List<string> paths)
        {
            for (int i = 0; i < tiles.Count && i < paths.Count; i++)
            {
                if (tiles[i] == null) yield break;
                byte[] b = null;
                try { if (FileManagerSecure.FileExists(paths[i])) b = FileManagerSecure.ReadAllBytes(paths[i]); } catch (Exception) { }
                var tex = b != null ? Pics.Decode(b) : null;
                if (tex != null) Pics.Show(tiles[i], tex, true);
                if (i % 4 == 3) yield return null;
            }
        }

        // the tiles for one kind in a grid; tap runs pick(item). Says what it found (or why nothing) through note.
        public static void Fill(MonoBehaviour host, RectTransform grid, string kind, string q, int limit, Action<string> note, Action<LibItem> pick)
        {
            if (!Scanned) { note(Scanning ? "Still reading your VaM folder. Tap this step again in a few seconds." : "Your VaM folder has not been read yet."); if (!Scanning) host.StartCoroutine(Scan()); return; }
            int total; var items = Find(kind, q, limit, out total);
            if (items.Count == 0) { note(q != "" && q != null ? "Nothing matches \"" + q + "\". Clear the search to see them all." : "None found in your VaM folder or packages."); return; }
            note(total + " found" + (total > items.Count ? " (first " + items.Count + "; search to narrow)" : "") + ".");
            var tiles = new List<RawImage>(); var thumbs = new List<string>();
            foreach (var it in items) { var item = it; var raw = Pics.Tile(grid, it.name, () => pick(item)); tiles.Add(raw); thumbs.Add(it.thumb); }
            host.StartCoroutine(Thumbs(tiles, thumbs));
        }
    }
}
