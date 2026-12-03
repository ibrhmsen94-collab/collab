using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
#if UNITY_6000_0_OR_NEWER
using PhysMat = UnityEngine.PhysicsMaterial;
using PhysCombine = UnityEngine.PhysicsMaterialCombine;
#else
using PhysMat = UnityEngine.PhysicMaterial;
using PhysCombine = UnityEngine.PhysicMaterialCombine;
#endif

namespace SandikDevir
{
    /// <summary>One block on the plinth. Reports impacts back to the game.</summary>
    public class Block : MonoBehaviour
    {
        public BlockType type;
        public Color tint;
        public Rigidbody rb;
        public SandikGame game;
        public bool down, dead;
        public float age, fuse = -1f;

        void OnCollisionEnter(Collision c)
        {
            if (dead || c.contactCount == 0) return;
            float v = Mathf.Abs(Vector3.Dot(c.relativeVelocity, c.GetContact(0).normal));
            if (v >= 1.8f) game.OnImpact(this, v);
        }
    }

    /// <summary>
    /// Builds the whole game in code: scene, plinth, cannon, levels, effects, audio and UI.
    /// Press Play in any scene of a URP project and it starts.
    /// </summary>
    public class SandikGame : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Bootstrap()
        {
            if (FindFirstObjectByType<SandikGame>() == null) new GameObject("Sandık Devir").AddComponent<SandikGame>();
        }

        const float G = 22f, Top = 2f, BallRadius = 0.38f, ShotSpeed = 48f, CannonDepth = 6.2f, Fov = 50f, Gap = 1.02f;
        // How much farther the camera and cannon sit from the stack than a tight framing would need.
        const float DistanceScale = 1.5f;

        static readonly Color[] Pal =
        {
            new Color(1.00f, 0.44f, 0.38f), new Color(1.00f, 0.73f, 0.22f), new Color(0.18f, 0.82f, 0.71f),
            new Color(0.29f, 0.66f, 1.00f), new Color(0.66f, 0.52f, 0.95f), new Color(1.00f, 0.95f, 0.84f),
        };

        enum State { Menu, Play, Won, Lost }

        class Shot { public Rigidbody rb; public float t; }

        Camera cam;
        UniversalAdditionalCameraData camData;
        Transform rig, gun, sky, slab;
        BoxCollider slabCollider;
        MeshFilter slabMesh;
        Light sun, flash;
        Volume volume;
        ParticleSystem chips;
        Transform chipFloor;
        Sfx sfx;
        GameUI ui;
        Material[] crateMats;
        Material stoneMat, bombMat, plankMat, ballMat;
        Mesh sphereMesh;
        PhysMat phys;
        readonly List<Transform> clouds = new List<Transform>();

        readonly List<Block> blocks = new List<Block>();
        readonly List<Shot> shots = new List<Shot>();
        readonly List<Block> boomQueue = new List<Block>();
        State state = State.Menu;
        int level, score, levelStartScore, balls, shotsFired, combo;
        float clock, lastShot = -1f, lastFire, endTimer, comboT, lastHitT, recoil, shake;
        float fitX = 1.6f, fitH = 3f, lastAspect;
        Vector3 camBase, aimAt;
        Block pendingHit;
        float pendingV;
        bool dirtyDiff;
#if UNITY_ANDROID && !UNITY_EDITOR
        AndroidJavaObject vibrator;
#endif

        // ---------- setup ----------

        void Awake()
        {
            Prefs.Load();
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Time.fixedDeltaTime = 1f / 90f;
            Physics.gravity = new Vector3(0, -G, 0);
            Physics.defaultSolverIterations = 12;
            Physics.defaultSolverVelocityIterations = 4;

            QuietTemplateScene();
            BuildWorld();
            sfx = cam.gameObject.AddComponent<Sfx>();
            sfx.Init();
            AudioListener.volume = Prefs.Vol;
            BuildUI();
            level = Prefs.Level;
            score = Prefs.Score;
            ApplyGfx();
            BuildLevel();
        }

        /// <summary>Turns off the template scene's camera, lights and listener so ours are the only ones.</summary>
        static void QuietTemplateScene()
        {
            foreach (var c in FindObjectsByType<Camera>(FindObjectsSortMode.None)) c.gameObject.SetActive(false);
            foreach (var l in FindObjectsByType<Light>(FindObjectsSortMode.None)) if (l.type == LightType.Directional) l.enabled = false;
            foreach (var a in FindObjectsByType<AudioListener>(FindObjectsSortMode.None)) a.enabled = false;
        }

        GameObject Prim(PrimitiveType t, Transform parent, Vector3 pos, Vector3 euler, Vector3 scale, Material m, bool collider = false, bool shadows = true)
        {
            var g = GameObject.CreatePrimitive(t);
            if (!collider) Destroy(g.GetComponent<Collider>());
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            g.transform.localEulerAngles = euler;
            g.transform.localScale = scale;
            var r = g.GetComponent<MeshRenderer>();
            r.sharedMaterial = m;
            r.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
            return g;
        }

        GameObject MeshObj(string name, Mesh mesh, Material m, Transform parent, Vector3 pos, Vector3 euler, Vector3 scale, bool shadows = true)
        {
            var g = new GameObject(name, typeof(MeshFilter), typeof(MeshRenderer));
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            g.transform.localEulerAngles = euler;
            g.transform.localScale = scale;
            g.GetComponent<MeshFilter>().sharedMesh = mesh;
            var r = g.GetComponent<MeshRenderer>();
            r.sharedMaterial = m;
            r.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
            return g;
        }

        void BuildWorld()
        {
            var world = transform;
            RenderSettings.fog = false;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.95f, 0.82f, 0.80f) * 0.95f;
            RenderSettings.ambientEquatorColor = new Color(0.62f, 0.50f, 0.72f) * 0.8f;
            RenderSettings.ambientGroundColor = new Color(0.20f, 0.30f, 0.50f) * 0.8f;

            // camera + sky
            var camGo = new GameObject("Kamera", typeof(Camera), typeof(AudioListener));
            camGo.tag = "MainCamera";
            camGo.transform.SetParent(world, false);
            cam = camGo.GetComponent<Camera>();
            cam.fieldOfView = Fov;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 340f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.08f, 0.1f, 0.29f);
            camData = cam.GetUniversalAdditionalCameraData();
            sky = Prim(PrimitiveType.Quad, cam.transform, new Vector3(0, 0, 300), Vector3.zero, Vector3.one, GameAssets.Unlit(TexGen.Sky()), false, false).transform;
            sky.GetComponent<MeshRenderer>().receiveShadows = false;

            // lights
            sun = new GameObject("Güneş").AddComponent<Light>();
            sun.transform.SetParent(world, false);
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.83f, 0.66f);
            sun.intensity = 1.7f;
            sun.shadowStrength = 0.75f;
            sun.shadowBias = 0.05f;
            sun.shadowNormalBias = 0.4f;
            sun.transform.rotation = Quaternion.LookRotation(new Vector3(9, -15, -11));
            flash = new GameObject("Patlama Işığı").AddComponent<Light>();
            flash.transform.SetParent(world, false);
            flash.type = LightType.Point;
            flash.color = new Color(1f, 0.64f, 0.29f);
            flash.range = 16f;
            flash.intensity = 0f;

            // post-processing
            var volGo = new GameObject("Post Processing", typeof(Volume));
            volGo.transform.SetParent(world, false);
            volume = volGo.GetComponent<Volume>();
            volume.isGlobal = true;
            volume.priority = 10;
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.Neutral);
            var bloom = profile.Add<Bloom>(true);
            bloom.intensity.Override(0.35f);
            bloom.threshold.Override(1.05f);
            bloom.scatter.Override(0.6f);
            var vignette = profile.Add<Vignette>(true);
            vignette.intensity.Override(0.2f);
            vignette.smoothness.Override(0.4f);
            var grade = profile.Add<ColorAdjustments>(true);
            grade.saturation.Override(12f);
            grade.contrast.Override(6f);
            volume.sharedProfile = profile;

            // ground
            Prim(PrimitiveType.Quad, world, Vector3.zero, new Vector3(90, 0, 0), new Vector3(320, 320, 1), GameAssets.Lit(Color.white, TexGen.Ground(), 0.1f), false, false);
            var floor = new GameObject("Zemin", typeof(BoxCollider));
            floor.transform.SetParent(world, false);
            floor.transform.localPosition = new Vector3(0, -0.5f, 0);
            floor.GetComponent<BoxCollider>().size = new Vector3(400, 1, 400);

            // scenery
            var hillMats = new[] { GameAssets.Lit(new Color(0.42f, 0.31f, 0.64f), null, 0.1f), GameAssets.Lit(new Color(0.54f, 0.35f, 0.66f), null, 0.1f) };
            float[,] hills = { { -38, -70, 20, 0 }, { -6, -92, 28, 1 }, { 30, -76, 22, 0 }, { 60, -62, 16, 1 }, { -66, -56, 15, 1 } };
            for (int i = 0; i < hills.GetLength(0); i++)
            {
                float r = hills[i, 2];
                Prim(PrimitiveType.Sphere, world, new Vector3(hills[i, 0], 0, hills[i, 1]), Vector3.zero, new Vector3(r * 2, r, r * 2), hillMats[(int)hills[i, 3]], false, false);
            }
            var leaf = new[] { GameAssets.Lit(new Color(0.18f, 0.61f, 0.53f), null, 0.15f), GameAssets.Lit(new Color(0.22f, 0.70f, 0.56f), null, 0.15f) };
            var trunk = GameAssets.Lit(new Color(0.54f, 0.35f, 0.27f), null, 0.1f);
            var cone = MeshGen.Cone(1f, 2.2f, 7);
            float[,] trees = { { -8, -9, 1.5f }, { 9, -12, 1.9f }, { -13, -20, 2.3f }, { 14, -24, 2.1f }, { -20, -8, 1.7f }, { 21, -10, 1.5f }, { -7, -30, 2.6f }, { 6, -34, 2.4f }, { 26, -30, 2.8f }, { -28, -28, 2.7f } };
            for (int i = 0; i < trees.GetLength(0); i++)
            {
                var t = new GameObject("Ağaç").transform;
                t.SetParent(world, false);
                t.localPosition = new Vector3(trees[i, 0], 0, trees[i, 1]);
                t.localScale = Vector3.one * trees[i, 2];
                Prim(PrimitiveType.Cylinder, t, new Vector3(0, 0.5f, 0), Vector3.zero, new Vector3(0.4f, 0.5f, 0.4f), trunk);
                MeshObj("Yaprak", cone, leaf[i % 2], t, new Vector3(0, 0.6f, 0), Vector3.zero, Vector3.one);
                MeshObj("Yaprak", cone, leaf[i % 2], t, new Vector3(0, 1.75f, 0), Vector3.zero, Vector3.one * 0.75f);
                MeshObj("Yaprak", cone, leaf[i % 2], t, new Vector3(0, 2.7f, 0), Vector3.zero, Vector3.one * 0.5f);
            }
            var cloudMat = GameAssets.Lit(new Color(1f, 0.9f, 0.93f), null, 0f);
            float[,] cl = { { -22, 24, -70, 3 }, { 18, 30, -80, 4 }, { 40, 20, -60, 2.6f }, { -48, 34, -90, 4.5f } };
            for (int i = 0; i < cl.GetLength(0); i++)
            {
                var c = new GameObject("Bulut").transform;
                c.SetParent(world, false);
                c.localPosition = new Vector3(cl[i, 0], cl[i, 1], cl[i, 2]);
                c.localScale = Vector3.one * cl[i, 3];
                float[,] puffs = { { 0, 0, 1 }, { 1.3f, -0.15f, 0.75f }, { -1.3f, -0.2f, 0.7f }, { 0.5f, 0.5f, 0.7f } };
                for (int p = 0; p < 4; p++)
                {
                    float k = puffs[p, 2] * 2f;
                    Prim(PrimitiveType.Sphere, c, new Vector3(puffs[p, 0], puffs[p, 1], 0), Vector3.zero, new Vector3(k, k * 0.62f, k), cloudMat, false, false);
                }
                clouds.Add(c);
            }

            // materials for blocks
            var crateTex = TexGen.Crate();
            crateMats = new Material[Pal.Length];
            for (int i = 0; i < Pal.Length; i++) crateMats[i] = GameAssets.Lit(Pal[i], crateTex, 0.5f);
            stoneMat = GameAssets.Lit(Color.white, TexGen.Stone(), 0.25f, 0.25f);
            bombMat = GameAssets.Lit(Color.white, TexGen.Bomb(), 0.55f);
            plankMat = GameAssets.Lit(Color.white, TexGen.Plank(), 0.3f);
            ballMat = GameAssets.Lit(new Color(0.17f, 0.18f, 0.4f), null, 0.78f, 0.35f);
            phys = new PhysMat("Blok") { dynamicFriction = 0.5f, staticFriction = 0.55f, bounciness = 0.05f, frictionCombine = PhysCombine.Average, bounceCombine = PhysCombine.Minimum };

            // plinth
            var slabGo = MeshObj("Kaide", MeshGen.RoundedBox(1, 0.4f, 1, 0.08f), GameAssets.Lit(new Color(0.98f, 0.91f, 0.82f), null, 0.35f), world, new Vector3(0, Top - 0.2f, 0), Vector3.zero, Vector3.one);
            slab = slabGo.transform;
            slabMesh = slabGo.GetComponent<MeshFilter>();
            slabGo.GetComponent<MeshRenderer>().receiveShadows = true;
            slabCollider = slabGo.AddComponent<BoxCollider>();
            slabCollider.sharedMaterial = phys;
            var stone = GameAssets.Lit(new Color(0.91f, 0.79f, 0.64f), null, 0.3f);
            Prim(PrimitiveType.Cylinder, world, new Vector3(0, (Top - 0.4f) / 2, 0), Vector3.zero, new Vector3(1.05f, (Top - 0.4f) / 2, 1.05f), stone, true);
            MeshObj("Bant", MeshGen.Torus(0.55f, 0.07f), GameAssets.Lit(Pal[1], null, 0.6f), world, new Vector3(0, 0.95f, 0), new Vector3(90, 0, 0), Vector3.one);
            Prim(PrimitiveType.Cylinder, world, new Vector3(0, 0.08f, 0), Vector3.zero, new Vector3(2.1f, 0.08f, 2.1f), stone, false, false);

            // cannon: carriage stays level, the gun pivots; both ride with the camera
            rig = new GameObject("Top Makinesi").transform;
            rig.SetParent(cam.transform, false);
            rig.localScale = Vector3.one * 0.66f;
            gun = new GameObject("Namlu").transform;
            gun.SetParent(rig, false);
            var blue = GameAssets.Lit(new Color(0.23f, 0.29f, 0.88f), null, 0.72f, 0.2f);
            var gold = GameAssets.Lit(Pal[1], null, 0.7f, 0.3f);
            var red = GameAssets.Lit(Pal[0], null, 0.5f, 0.1f);
            var dark = GameAssets.Lit(new Color(0.07f, 0.08f, 0.18f), null, 0.2f);
            Prim(PrimitiveType.Cylinder, gun, new Vector3(0, 0, 0.65f), new Vector3(90, 0, 0), new Vector3(0.9f, 1f, 0.9f), blue, false, false);
            Prim(PrimitiveType.Cylinder, gun, new Vector3(0, 0, 1.655f), new Vector3(90, 0, 0), new Vector3(0.58f, 0.005f, 0.58f), dark, false, false);
            MeshObj("Halka", MeshGen.Torus(0.46f, 0.075f), gold, gun, new Vector3(0, 0, 1.58f), Vector3.zero, Vector3.one, false);
            MeshObj("Halka", MeshGen.Torus(0.48f, 0.075f), gold, gun, new Vector3(0, 0, 0.9f), Vector3.zero, Vector3.one, false);
            MeshObj("Halka", MeshGen.Torus(0.5f, 0.08f), red, gun, new Vector3(0, 0, 0.1f), Vector3.zero, Vector3.one, false);
            Prim(PrimitiveType.Sphere, gun, new Vector3(0, 0, -0.3f), Vector3.zero, Vector3.one * 1.05f, blue, false, false);
            Prim(PrimitiveType.Sphere, gun, new Vector3(0, 0, -0.9f), Vector3.zero, Vector3.one * 0.32f, gold, false, false);
            foreach (var x in new[] { -0.78f, 0.78f })
            {
                Prim(PrimitiveType.Cylinder, rig, new Vector3(x, -0.3f, -0.1f), new Vector3(0, 0, 90), new Vector3(1.24f, 0.08f, 1.24f), red, false, false);
                Prim(PrimitiveType.Cylinder, rig, new Vector3(x, -0.3f, -0.1f), new Vector3(0, 0, 90), new Vector3(0.4f, 0.1f, 0.4f), gold, false, false);
            }
            Prim(PrimitiveType.Cylinder, rig, new Vector3(0, -0.3f, -0.1f), new Vector3(0, 0, 90), new Vector3(0.18f, 0.8f, 0.18f), dark, false, false);

            var tmp = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            sphereMesh = tmp.GetComponent<MeshFilter>().sharedMesh;
            Destroy(tmp);
            BuildParticles(world);
        }

        void BuildParticles(Transform world)
        {
            var go = new GameObject("Parçacıklar", typeof(ParticleSystem));
            go.transform.SetParent(world, false);
            chips = go.GetComponent<ParticleSystem>();
            chips.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = chips.main;
            main.loop = false;
            main.playOnAwake = false;
            main.startSpeed = 0f;
            main.startLifetime = 1f;
            main.startRotation3D = true;
            main.startRotationX = new ParticleSystem.MinMaxCurve(0, Mathf.PI * 2);
            main.startRotationY = new ParticleSystem.MinMaxCurve(0, Mathf.PI * 2);
            main.startRotationZ = new ParticleSystem.MinMaxCurve(0, Mathf.PI * 2);
            main.gravityModifier = 0.6f;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 900;
            var emission = chips.emission;
            emission.enabled = false;
            var shape = chips.shape;
            shape.enabled = false;
            var rot = chips.rotationOverLifetime;
            rot.enabled = true;
            rot.separateAxes = true;
            rot.x = new ParticleSystem.MinMaxCurve(-6, 6);
            rot.y = new ParticleSystem.MinMaxCurve(-6, 6);
            rot.z = new ParticleSystem.MinMaxCurve(-6, 6);
            var size = chips.sizeOverLifetime;
            size.enabled = true;
            size.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(new Keyframe(0, 1), new Keyframe(0.7f, 1), new Keyframe(1, 0)));
            chipFloor = new GameObject("Parçacık Zemini").transform;
            chipFloor.SetParent(world, false);
            chipFloor.localPosition = new Vector3(0, 0.05f, 0);
            var col = chips.collision;
            col.enabled = true;
            col.type = ParticleSystemCollisionType.Planes;
            col.SetPlane(0, chipFloor);
            col.dampen = 0.45f;
            col.bounce = 0.25f;
            var renderer = go.GetComponent<ParticleSystemRenderer>();
            renderer.renderMode = ParticleSystemRenderMode.Mesh;
            var cube = GameObject.CreatePrimitive(PrimitiveType.Cube);
            renderer.mesh = cube.GetComponent<MeshFilter>().sharedMesh;
            Destroy(cube);
            renderer.sharedMaterial = new Material(GameAssets.Load().particle);
            renderer.shadowCastingMode = ShadowCastingMode.Off;
        }

        void Emit(Vector3 pos, int n, Color[] colors, float speed, float up, float life)
        {
            var ep = new ParticleSystem.EmitParams();
            for (int i = 0; i < n; i++)
            {
                ep.position = pos;
                ep.velocity = Random.onUnitSphere * speed * Random.Range(0.35f, 1f) + Vector3.up * speed * up;
                ep.startColor = colors[Random.Range(0, colors.Length)];
                ep.startLifetime = life * Random.Range(0.6f, 1.2f);
                ep.startSize = Random.Range(0.1f, 0.22f);
                chips.Emit(ep, 1);
            }
        }

        void BuildUI()
        {
            ui = new GameObject("UI").AddComponent<GameUI>();
            ui.transform.SetParent(transform, false);
            ui.Build();
            ui.Pad.OnPress = Fire;
            ui.OnClick = () => sfx.Click();
            ui.OnPlay = () => { ui.ShowMenu(false); state = State.Play; ui.ShowHint(true); };
            ui.OnDiff = i =>
            {
                if (Prefs.Diff == i) return;
                Prefs.Diff = i;
                Prefs.Save();
                ui.Relabel();
                if (state == State.Menu) BuildLevel(); else dirtyDiff = true;
            };
            ui.OnLang = i => { Prefs.Lang = Loc.Lang = i; Prefs.Save(); ui.Relabel(); };
            ui.OnGfx = i => { Prefs.Gfx = i; Prefs.Save(); ApplyGfx(); ui.Relabel(); };
            ui.OnVolume = v => { Prefs.Vol = v; AudioListener.volume = v; };
            ui.OnVibration = on => { Prefs.Vib = on; ui.ShowVibration(on); Prefs.Save(); Vibrate(30); };
            ui.OnReset = () =>
            {
                level = 1; score = 0; dirtyDiff = false;
                if (state != State.Menu) state = State.Play;
                BuildLevel();
                ui.ShowResetDone();
            };
            ui.OnCloseSettings = () =>
            {
                ui.CloseSettings();
                Prefs.Save();
                if (!dirtyDiff) return;
                dirtyDiff = false;
                if (state == State.Menu) return;
                score = levelStartScore;
                state = State.Play;
                BuildLevel();
            };
            ui.OnCardButton = () =>
            {
                if (state == State.Won) level++; else score = levelStartScore;
                state = State.Play;
                BuildLevel();
            };
        }

        void ApplyGfx()
        {
            bool hi = Prefs.Gfx == 0;
            sun.shadows = hi ? LightShadows.Soft : LightShadows.None;
            if (camData != null)
            {
                camData.renderPostProcessing = hi;
                camData.antialiasing = hi ? AntialiasingMode.SubpixelMorphologicalAntiAliasing : AntialiasingMode.None;
            }
            volume.enabled = hi;
            var col = chips.collision;
            col.enabled = hi;
        }

        // ---------- levels ----------

        void BuildLevel()
        {
            foreach (var b in blocks) if (b != null) Destroy(b.gameObject);
            foreach (var s in shots) if (s.rb != null) Destroy(s.rb.gameObject);
            blocks.Clear();
            shots.Clear();
            boomQueue.Clear();
            pendingHit = null;
            pendingV = 0;

            int diff = Prefs.Diff;
            var items = Levels.Make(level, diff);
            float mx = 0, mz = 0, top = 0, weight = 0;
            foreach (var i in items)
            {
                mx = Mathf.Max(mx, Mathf.Abs(i.x) * Gap + i.sx / 2);
                mz = Mathf.Max(mz, Mathf.Abs(i.z) * Gap + i.sz / 2);
                top = Mathf.Max(top, i.y + i.sy / 2);
                weight += Levels.Weight[(int)i.type];
            }
            float hx = mx + 0.14f, hz = mz + 0.14f;
            slabMesh.sharedMesh = MeshGen.RoundedBox(hx * 2, 0.4f, hz * 2, 0.08f);
            slabCollider.size = new Vector3(hx * 2, 0.4f, hz * 2);

            foreach (var i in items)
            {
                var mat = i.type == BlockType.Stone ? stoneMat : i.type == BlockType.Bomb ? bombMat : i.type == BlockType.Plank ? plankMat : crateMats[i.color];
                var go = MeshObj("Blok", MeshGen.RoundedBox(i.sx, i.sy, i.sz, i.type == BlockType.Plank ? 0.06f : 0.09f), mat, transform,
                    new Vector3(i.x * Gap, Top + i.y * 1.001f, i.z * Gap), Vector3.zero, Vector3.one);
                var box = go.AddComponent<BoxCollider>();
                box.size = new Vector3(i.sx, i.sy, i.sz);
                box.sharedMaterial = phys;
                var rb = go.AddComponent<Rigidbody>();
                rb.mass = Levels.Mass[(int)i.type];
                rb.collisionDetectionMode = CollisionDetectionMode.Continuous;
                rb.interpolation = RigidbodyInterpolation.Interpolate;
                SetDamping(rb, 0.02f, 0.05f);
                rb.Sleep();
                var b = go.AddComponent<Block>();
                b.type = i.type;
                b.rb = rb;
                b.game = this;
                b.tint = i.type == BlockType.Crate ? Pal[i.color] : i.type == BlockType.Stone ? new Color(0.53f, 0.57f, 0.68f)
                       : i.type == BlockType.Bomb ? new Color(1f, 0.36f, 0.3f) : new Color(0.94f, 0.82f, 0.65f);
                blocks.Add(b);
            }

            balls = Mathf.Max(3, Mathf.CeilToInt((weight / 3.3f + 1.5f) * Difficulty.BallFactor[diff]));
            shotsFired = 0;
            endTimer = 0;
            combo = 0;
            levelStartScore = score;
            if (state != State.Menu) state = State.Play;
            Prefs.Level = level;
            Prefs.Score = score;
            Prefs.Save();
            fitX = hx;
            fitH = top;
            Frame();
            ui.HideCard();
            Hud();
        }

        /// <summary>Frames the stack for the current aspect ratio and parks the cannon at the bottom of the view.</summary>
        void Frame()
        {
            float aspect = Mathf.Max(0.3f, (float)Screen.width / Mathf.Max(1, Screen.height));
            lastAspect = aspect;
            cam.aspect = aspect;
            float t = Mathf.Tan(Fov * 0.5f * Mathf.Deg2Rad);
            float fit = Mathf.Max((fitX + 0.9f) / (t * aspect), (fitH / 2 + 3.6f) / t, 11.5f);
            float dist = CannonDepth + DistanceScale * (fit - CannonDepth);
            float cy = Top + fitH / 2 - 0.2f * dist * t;
            camBase = new Vector3(0, cy + 1.3f, dist);
            cam.transform.position = camBase;
            cam.transform.LookAt(new Vector3(0, cy, 0));
            rig.localPosition = new Vector3(0, -CannonDepth * t * 0.8f, CannonDepth);
            float h = 2f * 300f * t * 1.15f;
            sky.localScale = new Vector3(h * aspect * 1.1f, h, 1);
            aimAt = new Vector3(0, Top + fitH / 2, 0);
            gun.localPosition = Vector3.zero;
            gun.LookAt(aimAt);
        }

        int Points(BlockType t) => Mathf.RoundToInt(Levels.Points[(int)t] * Difficulty.Points[Prefs.Diff]);
        void Hud() => ui.SetHud(level, score, balls);

        // ---------- play ----------

        void Fire(Vector2 screen)
        {
            if (state != State.Play || ui.SettingsOpen) return;
            if (balls <= 0) { sfx.Empty(); return; }
            if (Time.time - lastShot < 0.2f) return;
            lastShot = Time.time;

            cam.transform.position = camBase;
            var ray = cam.ScreenPointToRay(screen);
            Vector3 target;
            if (Physics.Raycast(ray, out var hit, 250f, ~0, QueryTriggerInteraction.Ignore) && hit.collider.TryGetComponent<Block>(out var hb) && !hb.down)
                target = hit.point;
            else
            {
                var plane = new Plane(Vector3.forward, Vector3.zero);
                if (!plane.Raycast(ray, out float enter)) return;
                target = ray.GetPoint(enter);
            }

            aimAt = target;
            gun.localPosition = Vector3.zero;
            gun.LookAt(aimAt);
            var muzzle = gun.TransformPoint(0, 0, 1.75f);
            var dir = target - muzzle;
            float d = dir.magnitude, flight = d / ShotSpeed;
            var velocity = dir / d * ShotSpeed + Vector3.up * (0.5f * G * flight);

            var ball = new GameObject("Top", typeof(MeshFilter), typeof(MeshRenderer), typeof(SphereCollider), typeof(Rigidbody));
            ball.transform.SetParent(transform, false);
            ball.transform.position = muzzle;
            ball.transform.localScale = Vector3.one * BallRadius * 2;
            ball.GetComponent<MeshFilter>().sharedMesh = sphereMesh;
            ball.GetComponent<MeshRenderer>().sharedMaterial = ballMat;
            var rb = ball.GetComponent<Rigidbody>();
            rb.mass = Difficulty.BallMass[Prefs.Diff];
            // Fast ball: sweep every step so it can never pass through a block between physics steps.
            rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            rb.interpolation = RigidbodyInterpolation.Interpolate;
            SetVelocity(rb, velocity);
            shots.Add(new Shot { rb = rb });

            balls--;
            shotsFired++;
            recoil = 0.55f;
            shake = Mathf.Max(shake, 0.12f);
            lastFire = clock;
            flash.transform.position = muzzle;
            flash.intensity = 6f;
            Emit(muzzle, 10, new[] { new Color(1f, 0.95f, 0.84f), new Color(1f, 0.85f, 0.63f), new Color(0.73f, 0.7f, 0.84f) }, 3f, 0.5f, 0.5f);
            Hud();
            sfx.Fire();
            Vibrate(18);
            ui.ShowHint(false);
        }

        public void OnImpact(Block b, float v)
        {
            if (b.type == BlockType.Bomb && v > 6.5f && !b.dead && !boomQueue.Contains(b)) boomQueue.Add(b);
            if (v > pendingV) { pendingV = v; pendingHit = b; }
        }

        void Explode(Block c)
        {
            if (c == null || c.dead) return;
            c.dead = true;
            var p = c.transform.position;
            const float R = 3.4f;
            if (!c.down) { score += Points(BlockType.Bomb); Hud(); }
            blocks.Remove(c);
            Destroy(c.gameObject);
            foreach (var o in blocks)
            {
                var delta = o.transform.position - p;
                float d = delta.magnitude;
                if (d > R) continue;
                float k = (1 - d / R) * 15f / Mathf.Sqrt(o.rb.mass);
                o.rb.WakeUp();
                SetVelocity(o.rb, GetVelocity(o.rb) + delta / Mathf.Max(d, 0.3f) * k + Vector3.up * 0.45f * k);
                o.rb.angularVelocity = Random.insideUnitSphere * 8f;
                if (o.type == BlockType.Bomb && o.fuse < 0) o.fuse = 0.12f;
            }
            Emit(p, 46, new[] { Pal[1], Pal[0], Pal[5], new Color(0.16f, 0.13f, 0.25f) }, 11f, 0.3f, 1f);
            flash.transform.position = p + new Vector3(0, 0.5f, 1f);
            flash.intensity = 14f;
            shake = Mathf.Max(shake, 0.45f);
            sfx.Boom();
            Vibrate(80);
        }

        void Update()
        {
            Time.timeScale = ui.SettingsOpen ? 0f : 1f;
            if (Mathf.Abs((float)Screen.width / Mathf.Max(1, Screen.height) - lastAspect) > 0.001f) Frame();
            float dt = Time.deltaTime;

            if (!ui.SettingsOpen)
            {
                clock += dt;
                while (boomQueue.Count > 0)
                {
                    var b = boomQueue[boomQueue.Count - 1];
                    boomQueue.RemoveAt(boomQueue.Count - 1);
                    Explode(b);
                }
                if (pendingHit != null)
                {
                    if (clock - lastHitT > 0.045f)
                    {
                        lastHitT = clock;
                        sfx.Hit(pendingHit.type, pendingV / 22f);
                        if (pendingV > 9f && !pendingHit.dead) Emit(pendingHit.transform.position, 6, new[] { pendingHit.tint }, 4f, 0.3f, 0.6f);
                    }
                    pendingHit = null;
                    pendingV = 0;
                }

                int remaining = 0;
                for (int i = blocks.Count - 1; i >= 0; i--)
                {
                    var b = blocks[i];
                    if (b == null) { blocks.RemoveAt(i); continue; }
                    if (b.fuse >= 0)
                    {
                        b.fuse -= dt;
                        if (b.fuse < 0 && !boomQueue.Contains(b)) boomQueue.Add(b);
                    }
                    var pos = b.transform.position;
                    if (!b.down)
                    {
                        if (pos.y < Top - 0.45f)
                        {
                            b.down = true;
                            score += Points(b.type);
                            Hud();
                            if (clock - comboT > 1.6f) combo = 0;
                            sfx.Fall(combo++);
                            comboT = clock;
                        }
                        else remaining++;
                    }
                    else
                    {
                        b.age += dt;
                        if (b.age > 1.5f)
                        {
                            float s = Mathf.Max(0, 1 - (b.age - 1.5f) / 0.35f);
                            b.transform.localScale = Vector3.one * s;
                            if (s <= 0) { Destroy(b.gameObject); blocks.RemoveAt(i); }
                        }
                    }
                }

                for (int i = shots.Count - 1; i >= 0; i--)
                {
                    var s = shots[i];
                    s.t += dt;
                    var p = s.rb.position;
                    if (s.t > 4f || p.y < -3f || Mathf.Abs(p.z) > 110f) { Destroy(s.rb.gameObject); shots.RemoveAt(i); }
                }

                if (state == State.Play)
                {
                    if (remaining == 0 && shotsFired > 0)
                    {
                        endTimer += dt;
                        if (endTimer > 0.7f) Win();
                    }
                    else if (balls == 0 && shots.Count == 0 && boomQueue.Count == 0 && clock - lastFire > 4.6f) Lose(remaining);
                    else endTimer = 0;
                }
            }

            float rdt = Time.unscaledDeltaTime;
            recoil *= Mathf.Pow(0.002f, rdt);
            shake *= Mathf.Pow(0.004f, rdt);
            flash.intensity *= Mathf.Pow(0.0005f, rdt);
            bombMat.SetColor("_BaseColor", Color.Lerp(Color.white, new Color(1f, 0.7f, 0.66f), 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 5.5f)));
            cam.transform.position = camBase + (shake > 0.004f ? (Vector3)(Random.insideUnitCircle * shake) : Vector3.zero);
            gun.localPosition = Vector3.zero;
            gun.LookAt(aimAt);
            gun.localPosition = -(gun.localRotation * Vector3.forward) * recoil;
            for (int i = 0; i < clouds.Count; i++)
            {
                var c = clouds[i];
                c.position += Vector3.right * rdt * (0.25f + i * 0.08f);
                if (c.position.x > 80) c.position = new Vector3(-80, c.position.y, c.position.z);
            }
        }

        void Win()
        {
            state = State.Won;
            endTimer = 0;
            int left = balls, n = level;
            int bonus = Mathf.RoundToInt(left * 25 * Difficulty.Points[Prefs.Diff]);
            score += bonus;
            Hud();
            Prefs.Level = level + 1;
            Prefs.Score = score;
            Prefs.Save();
            for (int k = 0; k < 5; k++) Emit(new Vector3(Random.Range(-2.5f, 2.5f), Top + 3 + Random.Range(0f, 3f), 0), 22, Pal, 7f, 0.5f, 1.5f);
            sfx.Win();
            Vibrate(60);
            ui.ShowCard(() => Loc.Get("win", "n", n),
                        () => left > 0 ? Loc.Get("bonus", "k", left, "b", bonus) : Loc.Get("last"),
                        () => Loc.Get("next"));
        }

        void Lose(int remaining)
        {
            state = State.Lost;
            sfx.Lose();
            Vibrate(120);
            ui.ShowCard(() => Loc.Get("loseT"), () => Loc.Get("lose", "n", remaining), () => Loc.Get("retry"));
        }

        void OnApplicationPause(bool paused)
        {
            if (paused) Prefs.Save();
        }

        // ---------- platform helpers ----------

        void Vibrate(long ms)
        {
            if (!Prefs.Vib) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                if (vibrator == null)
                {
                    using (var player = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                    using (var activity = player.GetStatic<AndroidJavaObject>("currentActivity"))
                        vibrator = activity.Call<AndroidJavaObject>("getSystemService", "vibrator");
                }
                vibrator.Call("vibrate", ms);
            }
            catch (System.Exception)
            {
                Handheld.Vibrate();
            }
#elif UNITY_IOS && !UNITY_EDITOR
            if (ms >= 60) Handheld.Vibrate();
#endif
        }

        static Vector3 GetVelocity(Rigidbody rb)
        {
#if UNITY_6000_0_OR_NEWER
            return rb.linearVelocity;
#else
            return rb.velocity;
#endif
        }

        static void SetVelocity(Rigidbody rb, Vector3 v)
        {
#if UNITY_6000_0_OR_NEWER
            rb.linearVelocity = v;
#else
            rb.velocity = v;
#endif
        }

        static void SetDamping(Rigidbody rb, float linear, float angular)
        {
#if UNITY_6000_0_OR_NEWER
            rb.linearDamping = linear;
            rb.angularDamping = angular;
#else
            rb.drag = linear;
            rb.angularDrag = angular;
#endif
        }
    }
}
