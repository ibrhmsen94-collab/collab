using UnityEngine;
using UnityEngine.Rendering;

namespace SandikDevir
{
    /// <summary>
    /// Material templates the game clones at runtime. Kept in Resources so the URP shaders and
    /// their variants are part of every build. The editor script creates this asset automatically.
    /// </summary>
    [CreateAssetMenu(menuName = "Sandık Devir/Game Assets")]
    public class GameAssets : ScriptableObject
    {
        public Material lit;
        public Material unlit;
        public Material particle;

        public const string ResourceName = "SandikAssets";

        static GameAssets cached;

        public static GameAssets Load()
        {
            if (cached != null) return cached;
            cached = Resources.Load<GameAssets>(ResourceName);
            if (cached == null) cached = CreateInstance<GameAssets>();
            if (cached.lit == null) cached.lit = Fallback("Universal Render Pipeline/Lit", true);
            if (cached.unlit == null) cached.unlit = Fallback("Universal Render Pipeline/Unlit", false);
            if (cached.particle == null) cached.particle = Fallback("Universal Render Pipeline/Particles/Unlit", false);
            return cached;
        }

        static Material Fallback(string shader, bool lit)
        {
            var s = Shader.Find(shader);
            if (s != null) return new Material(s);
            var rp = GraphicsSettings.currentRenderPipeline;
            if (rp != null && rp.defaultMaterial != null) return new Material(rp.defaultMaterial);
            Debug.LogError("Sandık Devir: URP shader not found. Create the project from the Universal 3D (URP) template.");
            return new Material(Shader.Find(lit ? "Standard" : "Unlit/Texture"));
        }

        public static Material Lit(Color c, Texture tex = null, float smooth = 0.45f, float metal = 0f)
        {
            var m = new Material(Load().lit);
            m.SetColor("_BaseColor", c);
            m.color = c;
            if (tex != null) { m.SetTexture("_BaseMap", tex); m.mainTexture = tex; }
            m.SetFloat("_Smoothness", smooth);
            m.SetFloat("_Metallic", metal);
            return m;
        }

        public static Material Unlit(Texture tex)
        {
            var m = new Material(Load().unlit);
            m.SetTexture("_BaseMap", tex);
            m.mainTexture = tex;
            m.SetColor("_BaseColor", Color.white);
            return m;
        }
    }
}
