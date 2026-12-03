using System;
using System.Collections.Generic;
using UnityEngine;

namespace SandikDevir
{
    public enum BlockType { Crate = 0, Stone = 1, Bomb = 2, Plank = 3 }

    /// <summary>One block of a layout. Position is in crate units; y is the block centre above the plinth.</summary>
    public class Item
    {
        public float x, y, z, sx = 1, sy = 1, sz = 1;
        public BlockType type;
        public int color;
    }

    /// <summary>Deterministic per-level random numbers (mulberry32).</summary>
    public class Rng
    {
        uint s;
        public Rng(int seed) { s = (uint)seed; }
        public float Next()
        {
            s += 0x6D2B79F5u;
            uint t = s;
            t = (t ^ (t >> 15)) * (t | 1u);
            t ^= t + (t ^ (t >> 7)) * (t | 61u);
            return ((t ^ (t >> 14)) >> 0) / 4294967296f;
        }
        public int Range(int n) => Mathf.Min(n - 1, (int)(Next() * n));
    }

    public static class Levels
    {
        public static readonly float[] Mass = { 1f, 3f, 0.8f, 1.2f };
        public static readonly float[] Weight = { 1f, 2.2f, 0.2f, 0.8f };
        public static readonly int[] Points = { 10, 20, 10, 10 };

        static Item C(float x, float row, float z = 0) => new Item { x = x, y = row + 0.5f, z = z };
        static Item K(float x, float h, float z = 0, float w = 3) => new Item { x = x, y = h + 0.25f, z = z, sx = w, sy = 0.5f, type = BlockType.Plank };

        static List<Item> Grid(int w, int h, int d = 1)
        {
            var a = new List<Item>();
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    for (int z = 0; z < d; z++)
                        a.Add(C(x - (w - 1) / 2f, y, z - (d - 1) / 2f));
            return a;
        }

        static int B(bool v) => v ? 1 : 0;

        static readonly Func<int, Rng, List<Item>>[] Patterns =
        {
            // wall
            (s, r) => Grid(3 + B(s > 0), 3 + s),
            // pyramid
            (s, r) => { var a = new List<Item>(); int n = 4 + B(s > 0); for (int y = 0; y < n; y++) for (int x = 0; x < n - y; x++) a.Add(C(x - (n - y - 1) / 2f, y)); return a; },
            // gate
            (s, r) =>
            {
                var a = new List<Item>(); int h = 3 + B(s > 1);
                for (int y = 0; y < h; y++) { a.Add(C(-1, y)); a.Add(C(1, y)); }
                a.Add(K(0, h));
                a.Add(C(-1, h + 0.5f)); a.Add(C(0, h + 0.5f)); a.Add(C(1, h + 0.5f)); a.Add(C(-0.5f, h + 1.5f)); a.Add(C(0.5f, h + 1.5f));
                if (s > 0) a.Add(C(0, h + 2.5f));
                return a;
            },
            // stairs
            (s, r) => { var a = new List<Item>(); int w = 4 + B(s > 0); for (int i = 0; i < w; i++) for (int y = 0; y <= i; y++) a.Add(C(i - (w - 1) / 2f, y)); return a; },
            // floors
            (s, r) =>
            {
                var a = new List<Item>(); float h = 0;
                for (int i = 0; i < 3 + B(s > 0); i++) { a.Add(C(-1, h)); a.Add(C(1, h)); a.Add(K(0, h + 1)); h += 1.5f; }
                a.Add(C(0, h)); if (s > 1) a.Add(C(0, h + 1));
                return a;
            },
            // tower
            (s, r) => Grid(2, 4 + s, 2),
            // bridge
            (s, r) =>
            {
                var a = new List<Item>(); int p = 2 + B(s > 0);
                foreach (var x in new[] { -2f, 0f, 2f }) for (int y = 0; y < p; y++) a.Add(C(x, y));
                a.Add(K(-1, p, 0, 2)); a.Add(K(1, p, 0, 2));
                foreach (var x in new[] { -1.5f, -0.5f, 0.5f, 1.5f }) a.Add(C(x, p + 0.5f));
                foreach (var x in new[] { -1f, 0f, 1f }) a.Add(C(x, p + 1.5f));
                if (s > 0) { a.Add(C(-0.5f, p + 2.5f)); a.Add(C(0.5f, p + 2.5f)); }
                return a;
            },
            // castle
            (s, r) =>
            {
                int h = 2 + B(s > 1); var a = Grid(5, h);
                a.Add(C(-2, h)); a.Add(C(0, h)); a.Add(C(2, h)); a.Add(C(-2, h + 1)); a.Add(C(2, h + 1));
                if (s > 0) a.Add(C(0, h + 1));
                return a;
            },
            // city
            (s, r) =>
            {
                var a = new List<Item>();
                var hs = new[] { 2, 3, 5 };
                for (int i = 0; i < 3; i++) hs[i] += r.Range(2) + B(s > 1);
                for (int i = 2; i > 0; i--) { int j = r.Range(i + 1); (hs[i], hs[j]) = (hs[j], hs[i]); }
                var xs = new[] { -2f, 0f, 2f };
                for (int i = 0; i < 3; i++) for (int y = 0; y < hs[i]; y++) a.Add(C(xs[i], y));
                if (hs[0] == hs[1]) a.Add(K(-1, hs[0], 0, 3));
                return a;
            },
            // ziggurat
            (s, r) =>
            {
                var a = new List<Item>();
                var ws = s > 0 ? new[] { 3, 3, 3, 2, 2, 1 } : new[] { 3, 3, 2, 2, 1 };
                for (int y = 0; y < ws.Length; y++) { int w = ws[y]; for (int x = 0; x < w; x++) for (int z = 0; z < w; z++) a.Add(C(x - (w - 1) / 2f, y, z - (w - 1) / 2f)); }
                return a;
            },
            // cross
            (s, r) => { var a = new List<Item>(); for (int y = 0; y < 4 + s; y++) { a.Add(C(0, y, 0)); a.Add(C(-1, y, 0)); a.Add(C(1, y, 0)); a.Add(C(0, y, -1)); a.Add(C(0, y, 1)); } return a; },
            // ring
            (s, r) => { var a = new List<Item>(); for (int y = 0; y < 3 + s; y++) for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) if (x != 0 || z != 0) a.Add(C(x, y, z)); return a; },
            // deep floors
            (s, r) =>
            {
                var a = new List<Item>(); float h = 0;
                for (int i = 0; i < 2 + B(s > 0); i++) { foreach (var z in new[] { -0.5f, 0.5f }) { a.Add(C(-1, h, z)); a.Add(C(1, h, z)); a.Add(K(0, h + 1, z)); } h += 1.5f; }
                a.Add(C(0, h, -0.5f)); a.Add(C(0, h, 0.5f));
                return a;
            },
            // cube
            (s, r) => Grid(3, 4 + B(s > 0), 3),
        };

        public static int Count => Patterns.Length;

        public static List<Item> Make(int level, int diff)
        {
            int s = Mathf.Min(2, (level - 1) / Patterns.Length);
            var rnd = new Rng(level * 7919 + 17);
            var items = Patterns[(level - 1) % Patterns.Length](s, rnd);

            var plain = items.FindAll(i => i.type == BlockType.Crate);
            int scheme = rnd.Range(4), off = rnd.Range(6);
            foreach (var i in items)
            {
                int v = scheme == 0 ? Mathf.FloorToInt(i.y)
                      : scheme == 1 ? Mathf.RoundToInt(i.x * 2)
                      : scheme == 2 ? Mathf.RoundToInt(i.x + i.y + i.z)
                      : rnd.Range(6);
                i.color = (((v + off) % 6) + 6) % 6;
            }
            if (level >= 3)
            {
                int bombs = 1 + B(level >= 8) + B(level > Patterns.Length);
                while (bombs-- > 0 && plain.Count > 0) { int k = rnd.Range(plain.Count); plain[k].type = BlockType.Bomb; plain.RemoveAt(k); }
            }
            if (level >= 5)
                foreach (var i in plain) if (rnd.Next() < Difficulty.HeavyChance[diff]) i.type = BlockType.Stone;
            return items;
        }
    }
}
