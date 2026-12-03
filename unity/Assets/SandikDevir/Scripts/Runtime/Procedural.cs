using System.Collections.Generic;
using UnityEngine;

namespace SandikDevir
{
    /// <summary>Meshes built in code: bevelled boxes, flat-shaded cones and a torus.</summary>
    public static class MeshGen
    {
        static readonly Dictionary<string, Mesh> Cache = new Dictionary<string, Mesh>();

        /// <summary>Box with a one-step bevel of radius r on every edge and smooth bevel normals.</summary>
        public static Mesh RoundedBox(float w, float h, float d, float r)
        {
            string key = $"rb{w:0.###}|{h:0.###}|{d:0.###}|{r:0.###}";
            if (Cache.TryGetValue(key, out var cached)) return cached;

            var half = new Vector3(w / 2, h / 2, d / 2);
            var verts = new List<Vector3>();
            var norms = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();
            float[] uvStops = { 0f, 0.07f, 0.93f, 1f };

            for (int axis = 0; axis < 3; axis++)
                for (int sign = -1; sign <= 1; sign += 2)
                {
                    int ua = (axis + 1) % 3, va = (axis + 2) % 3;
                    var faceN = Vector3.zero; faceN[axis] = sign;
                    float[] us = { -half[ua], -half[ua] + r, half[ua] - r, half[ua] };
                    float[] vs = { -half[va], -half[va] + r, half[va] - r, half[va] };
                    int baseIdx = verts.Count;
                    for (int j = 0; j < 4; j++)
                        for (int i = 0; i < 4; i++)
                        {
                            var p = Vector3.zero;
                            p[axis] = sign * half[axis];
                            p[ua] = us[i];
                            p[va] = vs[j];
                            var c = new Vector3(
                                Mathf.Clamp(p.x, -half.x + r, half.x - r),
                                Mathf.Clamp(p.y, -half.y + r, half.y - r),
                                Mathf.Clamp(p.z, -half.z + r, half.z - r));
                            var n = p - c;
                            n = n.sqrMagnitude > 1e-8f ? n.normalized : faceN;
                            verts.Add(c + n * r);
                            norms.Add(n);
                            uvs.Add(new Vector2(sign > 0 ? uvStops[i] : 1f - uvStops[i], uvStops[j]));
                        }
                    for (int j = 0; j < 3; j++)
                        for (int i = 0; i < 3; i++)
                        {
                            int a = baseIdx + j * 4 + i, b = a + 1, c2 = a + 4, e = a + 5;
                            AddQuad(tris, verts, faceN, a, b, e, c2);
                        }
                }

            var m = new Mesh { name = key };
            m.SetVertices(verts);
            m.SetNormals(norms);
            m.SetUVs(0, uvs);
            m.SetTriangles(tris, 0);
            m.RecalculateBounds();
            m.RecalculateTangents();
            Cache[key] = m;
            return m;
        }

        /// <summary>Adds quad a-b-c-d (in order around the edge), wound so it faces along <paramref name="outward"/>.</summary>
        static void AddQuad(List<int> tris, List<Vector3> v, Vector3 outward, int a, int b, int c, int d)
        {
            var n = Vector3.Cross(v[b] - v[a], v[c] - v[a]);
            if (n.sqrMagnitude < 1e-12f) n = Vector3.Cross(v[c] - v[a], v[d] - v[a]);
            if (Vector3.Dot(n, outward) >= 0) { tris.Add(a); tris.Add(b); tris.Add(c); tris.Add(a); tris.Add(c); tris.Add(d); }
            else { tris.Add(a); tris.Add(c); tris.Add(b); tris.Add(a); tris.Add(d); tris.Add(c); }
        }

        /// <summary>Low-poly cone, base at y=0, flat shaded.</summary>
        public static Mesh Cone(float radius, float height, int seg)
        {
            string key = $"cone{radius}|{height}|{seg}";
            if (Cache.TryGetValue(key, out var cached)) return cached;
            var verts = new List<Vector3>();
            var tris = new List<int>();
            var tip = new Vector3(0, height, 0);
            for (int i = 0; i < seg; i++)
            {
                float a0 = i * Mathf.PI * 2 / seg, a1 = (i + 1) * Mathf.PI * 2 / seg;
                var p0 = new Vector3(Mathf.Cos(a0) * radius, 0, Mathf.Sin(a0) * radius);
                var p1 = new Vector3(Mathf.Cos(a1) * radius, 0, Mathf.Sin(a1) * radius);
                var mid = (p0 + p1) * 0.5f;
                int k = verts.Count;
                verts.Add(p0); verts.Add(p1); verts.Add(tip);
                var n = Vector3.Cross(p1 - p0, tip - p0);
                if (Vector3.Dot(n, mid) >= 0) { tris.Add(k); tris.Add(k + 1); tris.Add(k + 2); }
                else { tris.Add(k); tris.Add(k + 2); tris.Add(k + 1); }
            }
            var m = new Mesh { name = key };
            m.SetVertices(verts);
            m.SetTriangles(tris, 0);
            m.RecalculateNormals();
            m.RecalculateBounds();
            Cache[key] = m;
            return m;
        }

        /// <summary>Torus around the local Z axis.</summary>
        public static Mesh Torus(float radius, float tube, int seg = 32, int sides = 12)
        {
            string key = $"torus{radius}|{tube}";
            if (Cache.TryGetValue(key, out var cached)) return cached;
            var verts = new List<Vector3>();
            var norms = new List<Vector3>();
            var tris = new List<int>();
            for (int i = 0; i <= seg; i++)
            {
                float u = i * Mathf.PI * 2 / seg;
                var centre = new Vector3(Mathf.Cos(u) * radius, Mathf.Sin(u) * radius, 0);
                for (int j = 0; j <= sides; j++)
                {
                    float v = j * Mathf.PI * 2 / sides;
                    var n = new Vector3(Mathf.Cos(u) * Mathf.Cos(v), Mathf.Sin(u) * Mathf.Cos(v), Mathf.Sin(v));
                    verts.Add(centre + n * tube);
                    norms.Add(n);
                }
            }
            for (int i = 0; i < seg; i++)
                for (int j = 0; j < sides; j++)
                {
                    int a = i * (sides + 1) + j, b = a + sides + 1;
                    AddQuad(tris, verts, norms[a] + norms[b + 1], a, b, b + 1, a + 1);
                }
            var m = new Mesh { name = key };
            m.SetVertices(verts);
            m.SetNormals(norms);
            m.SetTriangles(tris, 0);
            m.RecalculateBounds();
            Cache[key] = m;
            return m;
        }
    }

    /// <summary>Textures drawn in code: crate faces, sky, ground and UI shapes.</summary>
    public static class TexGen
    {
        public delegate Color Painter(float x, float y);

        public static Texture2D Paint(int w, int h, Painter p, bool mip = true, TextureWrapMode wrap = TextureWrapMode.Clamp)
        {
            var t = new Texture2D(w, h, TextureFormat.RGBA32, mip) { wrapMode = wrap, filterMode = FilterMode.Trilinear, anisoLevel = 4 };
            var px = new Color32[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    px[y * w + x] = p((x + 0.5f) / w, (y + 0.5f) / h);
            t.SetPixels32(px);
            t.Apply(mip, false);
            return t;
        }

        /// <summary>Signed distance to a rounded rectangle centred at (cx, cy); negative inside.</summary>
        public static float RoundRect(float x, float y, float cx, float cy, float hw, float hh, float r)
        {
            float qx = Mathf.Abs(x - cx) - hw + r, qy = Mathf.Abs(y - cy) - hh + r;
            return new Vector2(Mathf.Max(qx, 0), Mathf.Max(qy, 0)).magnitude + Mathf.Min(Mathf.Max(qx, qy), 0) - r;
        }

        static float Cover(float dist, float px) => Mathf.Clamp01(0.5f - dist / px);
        static Color Over(Color under, Color over, float a) => Color.Lerp(under, over, a * over.a);

        static readonly Vector2[] Rivets = { new Vector2(.23f, .23f), new Vector2(.77f, .23f), new Vector2(.23f, .77f), new Vector2(.77f, .77f) };

        /// <summary>Light crate face, tinted by the material colour.</summary>
        public static Texture2D Crate()
        {
            const float px = 1f / 256;
            return Paint(256, 256, (x, y) =>
            {
                var c = Color.white;
                c = Over(c, new Color(0.78f, 0.78f, 0.78f), Cover(RoundRect(x, y, .5f, .5f, .4f, .4f, .1f), px));
                c = Over(c, new Color(0.93f, 0.93f, 0.93f), Cover(RoundRect(x, y, .5f, .5f, .36f, .36f, .08f), px));
                float cross = Mathf.Min(RoundRect(x, y, .5f, .5f, .23f, .02f, .02f), RoundRect(x, y, .5f, .5f, .02f, .23f, .02f));
                c = Over(c, new Color(0.84f, 0.84f, 0.84f), Cover(cross, px));
                foreach (var r in Rivets) c = Over(c, new Color(0.7f, 0.7f, 0.7f), Cover(Vector2.Distance(new Vector2(x, y), r) - .028f, px));
                return c;
            });
        }

        public static Texture2D Stone()
        {
            const float px = 1f / 256;
            return Paint(256, 256, (x, y) =>
            {
                var c = new Color(0.53f, 0.57f, 0.68f);
                c = Over(c, new Color(0.36f, 0.41f, 0.52f), Cover(RoundRect(x, y, .5f, .5f, .38f, .38f, .05f), px));
                c = Over(c, new Color(0.45f, 0.49f, 0.61f), Cover(RoundRect(x, y, .5f, .5f, .33f, .33f, .04f), px));
                for (int i = 0; i < 8; i++)
                {
                    float a = i * Mathf.PI / 4;
                    var p = new Vector2(.5f + Mathf.Cos(a) * .41f * (i % 2 == 0 ? 1f : 1.414f), .5f + Mathf.Sin(a) * .41f * (i % 2 == 0 ? 1f : 1.414f));
                    c = Over(c, new Color(0.81f, 0.84f, 0.9f), Cover(Vector2.Distance(new Vector2(x, y), p) - .03f, px));
                }
                return c;
            });
        }

        public static Texture2D Bomb()
        {
            const float px = 1f / 256;
            var dark = new Color(0.16f, 0.13f, 0.25f);
            var yellow = new Color(1f, 0.76f, 0.28f);
            var red = new Color(1f, 0.36f, 0.3f);
            var cream = new Color(1f, 0.97f, 0.92f);
            return Paint(256, 256, (x, y) =>
            {
                var c = dark;
                if (RoundRect(x, y, .5f, .5f, .41f, .41f, .09f) < 0 && Mathf.Repeat((x + y) * 4f, 1f) < .5f) c = yellow;
                var p = new Vector2(x, y);
                float d = Vector2.Distance(p, new Vector2(.5f, .5f));
                c = Over(c, dark, Cover(d - .29f, px));
                c = Over(c, red, Cover(d - .23f, px));
                c = Over(c, cream, Cover(RoundRect(x, y, .5f, .56f, .045f, .11f, .04f), px));
                c = Over(c, cream, Cover(Vector2.Distance(p, new Vector2(.5f, .36f)) - .05f, px));
                return c;
            });
        }

        public static Texture2D Plank()
        {
            return Paint(256, 64, (x, y) =>
            {
                var c = new Color(0.94f, 0.82f, 0.65f);
                for (int i = 0; i < 4; i++)
                {
                    float line = .19f + i * .22f + Mathf.Sin(x * 6.3f + i) * .02f;
                    c = Color.Lerp(c, new Color(0.7f, 0.5f, 0.32f), Mathf.Clamp01(1f - Mathf.Abs(y - line) * 90f) * .45f);
                }
                return c;
            });
        }

        /// <summary>Dusk gradient with a sun glow and a few stars, painted in screen space.</summary>
        public static Texture2D Sky()
        {
            var stops = new[]
            {
                (0.00f, new Color(1.00f, 0.82f, 0.56f)),
                (0.38f, new Color(1.00f, 0.80f, 0.54f)),
                (0.48f, new Color(1.00f, 0.54f, 0.36f)),
                (0.60f, new Color(0.69f, 0.31f, 0.56f)),
                (0.78f, new Color(0.26f, 0.20f, 0.56f)),
                (1.00f, new Color(0.08f, 0.10f, 0.29f)),
            };
            var rnd = new System.Random(7);
            var stars = new Vector3[40];
            for (int i = 0; i < stars.Length; i++) stars[i] = new Vector3((float)rnd.NextDouble(), 0.75f + (float)rnd.NextDouble() * 0.25f, 0.6f + (float)rnd.NextDouble() * 0.4f);
            return Paint(256, 512, (x, y) =>
            {
                var c = stops[0].Item2;
                for (int i = 1; i < stops.Length; i++)
                    if (y <= stops[i].Item1) { c = Color.Lerp(stops[i - 1].Item2, stops[i].Item2, Mathf.InverseLerp(stops[i - 1].Item1, stops[i].Item1, y)); break; }
                float d = new Vector2((x - 0.24f) * 1.0f, (y - 0.47f) * 2.0f).magnitude;
                c += new Color(1f, 0.85f, 0.6f) * (Mathf.Exp(-d * 9f) * 0.9f + Mathf.Exp(-d * 2.6f) * 0.25f);
                foreach (var s in stars)
                    c += Color.white * s.z * Mathf.Clamp01(1f - new Vector2((x - s.x) * 256, (y - s.y) * 512).magnitude / 1.4f);
                c.a = 1f;
                return c;
            }, false);
        }

        public static Texture2D Ground()
        {
            return Paint(256, 256, (x, y) =>
            {
                float d = Vector2.Distance(new Vector2(x, y), new Vector2(.5f, .5f)) * 2f;
                var a = new Color(0.34f, 0.78f, 0.62f);
                var b = new Color(0.23f, 0.65f, 0.55f);
                var c = new Color(0.16f, 0.43f, 0.47f);
                return d < 0.12f ? Color.Lerp(a, b, d / 0.12f) : Color.Lerp(b, c, Mathf.Clamp01((d - 0.12f) / 0.88f));
            });
        }

        /// <summary>White rounded square for 9-sliced UI panels.</summary>
        public static Sprite RoundedSprite(int size = 64, int radius = 22)
        {
            var t = Paint(size, size, (x, y) =>
            {
                float d = RoundRect(x * size, y * size, size / 2f, size / 2f, size / 2f, size / 2f, radius);
                return new Color(1, 1, 1, Mathf.Clamp01(0.5f - d));
            }, false);
            t.filterMode = FilterMode.Bilinear;
            return Sprite.Create(t, new Rect(0, 0, size, size), new Vector2(.5f, .5f), 100, 0, SpriteMeshType.FullRect, new Vector4(radius, radius, radius, radius));
        }

        /// <summary>Square launcher icon matching the game's look.</summary>
        public static Texture2D Icon(int size)
        {
            float px = 1f / size;
            var sky = Sky();
            var colors = new[] { new Color(1f, .44f, .38f), new Color(1f, .73f, .22f), new Color(.18f, .82f, .71f) };
            var rects = new[] { new Vector4(.33f, .36f, .14f, .14f), new Vector4(.67f, .36f, .14f, .14f), new Vector4(.5f, .68f, .14f, .14f) };
            var tex = Paint(size, size, (x, y) =>
            {
                var c = sky.GetPixelBilinear(0.24f + (x - .5f) * .6f, 0.35f + y * 0.55f);
                c = Over(c, new Color(.98f, .91f, .82f), Cover(RoundRect(x, y, .5f, .17f, .38f, .035f, .02f), px));
                for (int i = 0; i < 3; i++)
                {
                    var r = rects[i];
                    float d = RoundRect(x, y, r.x, r.y, r.z, r.w, .03f);
                    c = Over(c, new Color(0, 0, 0, .35f), Cover(d - .012f, px));
                    c = Over(c, colors[i], Cover(d, px));
                    c = Over(c, colors[i] * 1.12f, Cover(RoundRect(x, y, r.x, r.y, r.z - .03f, r.w - .03f, .02f), px));
                }
                c = Over(c, new Color(.17f, .18f, .4f), Cover(Vector2.Distance(new Vector2(x, y), new Vector2(.8f, .82f)) - .085f, px));
                c.a = 1;
                return c;
            }, false);
            Object.DestroyImmediate(sky);
            return tex;
        }
    }
}
