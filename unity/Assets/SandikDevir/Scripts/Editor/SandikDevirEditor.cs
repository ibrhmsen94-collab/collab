using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace SandikDevir.EditorTools
{
    /// <summary>
    /// One-click setup for the game: material assets, the game scene, Android player settings and builds.
    /// Menu: "Sandık Devir" in the Unity menu bar.
    /// </summary>
    [InitializeOnLoad]
    public static class SandikDevirEditor
    {
        const string Root = "Assets/SandikDevir";
        const string AssetPath = Root + "/Resources/" + GameAssets.ResourceName + ".asset";
        const string ScenePath = Root + "/Scenes/SandikDevir.unity";
        const string IconPath = Root + "/Icon.png";

        static SandikDevirEditor()
        {
            EditorApplication.delayCall += () => EnsureAssets();
        }

        static void EnsureFolder(string path)
        {
            if (AssetDatabase.IsValidFolder(path)) return;
            string parent = Path.GetDirectoryName(path).Replace('\\', '/');
            EnsureFolder(parent);
            AssetDatabase.CreateFolder(parent, Path.GetFileName(path));
        }

        /// <summary>Creates the material templates the game clones at runtime, so their shaders ship in builds.</summary>
        public static GameAssets EnsureAssets()
        {
            var assets = AssetDatabase.LoadAssetAtPath<GameAssets>(AssetPath);
            if (assets != null && assets.lit != null && assets.unlit != null && assets.particle != null) return assets;

            if (GraphicsSettings.currentRenderPipeline == null || Shader.Find("Universal Render Pipeline/Lit") == null)
            {
                Debug.LogError("Sandık Devir: this project does not use URP. Create a new project from the \"Universal 3D\" template and copy the SandikDevir folder into it.");
                return assets;
            }

            EnsureFolder(Root + "/Resources");
            EnsureFolder(Root + "/Materials");
            if (assets == null)
            {
                assets = ScriptableObject.CreateInstance<GameAssets>();
                AssetDatabase.CreateAsset(assets, AssetPath);
            }
            assets.lit = MakeMaterial("Lit", "Universal Render Pipeline/Lit");
            assets.unlit = MakeMaterial("Unlit", "Universal Render Pipeline/Unlit");
            assets.particle = MakeMaterial("Particle", "Universal Render Pipeline/Particles/Unlit");
            EditorUtility.SetDirty(assets);
            AssetDatabase.SaveAssets();
            Debug.Log("Sandık Devir: material templates created in " + Root + "/Materials.");
            return assets;
        }

        static Material MakeMaterial(string name, string shader)
        {
            string path = Root + "/Materials/" + name + ".mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m != null) return m;
            m = new Material(Shader.Find(shader)) { name = name };
            AssetDatabase.CreateAsset(m, path);
            return m;
        }

        /// <summary>Creates the (empty) game scene once and makes it the only scene in the build.</summary>
        static string EnsureScene()
        {
            if (!File.Exists(ScenePath))
            {
                if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return null;
                EnsureFolder(Root + "/Scenes");
                var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                new GameObject("Sandık Devir").AddComponent<SandikGame>();
                EditorSceneManager.SaveScene(scene, ScenePath);
            }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            return ScenePath;
        }

        [MenuItem("Sandık Devir/Oyun sahnesini aç", false, 1)]
        static void OpenScene()
        {
            EnsureAssets();
            var path = EnsureScene();
            if (path != null && EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                EditorSceneManager.OpenScene(path, OpenSceneMode.Single);
        }

        [MenuItem("Sandık Devir/Android ayarlarını uygula", false, 20)]
        static void ConfigureAndroid()
        {
            EnsureAssets();
            EnsureScene();
            var android = NamedBuildTarget.Android;
            PlayerSettings.companyName = "SandikDevir";
            PlayerSettings.productName = "Sandık Devir";
            PlayerSettings.bundleVersion = "3.0";
            PlayerSettings.Android.bundleVersionCode = 3;
            PlayerSettings.SetApplicationIdentifier(android, "com.sandikdevir.game");
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.SetScriptingBackend(android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel24;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;
            // Offline game: no INTERNET or storage permission, no cleartext HTTP.
            PlayerSettings.Android.forceInternetPermission = false;
            PlayerSettings.Android.forceSDCardPermission = false;
            PlayerSettings.insecureHttpOption = InsecureHttpOption.NotAllowed;
            PlayerSettings.Android.renderOutsideSafeArea = true;
            PlayerSettings.SetManagedStrippingLevel(android, ManagedStrippingLevel.Medium);
            ApplyIcon();
            AssetDatabase.SaveAssets();
            Debug.Log("Sandık Devir: Android player settings applied.");
        }

        static void ApplyIcon()
        {
            if (!File.Exists(IconPath))
            {
                var tex = TexGen.Icon(512);
                File.WriteAllBytes(IconPath, tex.EncodeToPNG());
                Object.DestroyImmediate(tex);
                AssetDatabase.ImportAsset(IconPath);
            }
            var icon = AssetDatabase.LoadAssetAtPath<Texture2D>(IconPath);
            if (icon != null) PlayerSettings.SetIcons(NamedBuildTarget.Unknown, new[] { icon }, IconKind.Any);
        }

        [MenuItem("Sandık Devir/Android APK oluştur", false, 21)]
        static void BuildApk() => BuildAndroid(false);

        [MenuItem("Sandık Devir/Android App Bundle oluştur (Play Store)", false, 22)]
        static void BuildAab() => BuildAndroid(true);

        static void BuildAndroid(bool appBundle)
        {
            ConfigureAndroid();
            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.Android &&
                !EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.Android, BuildTarget.Android))
            {
                EditorUtility.DisplayDialog("Sandık Devir", "Android platformuna geçilemedi. Unity Hub'dan bu Unity sürümüne \"Android Build Support\" modülünü ekleyin.", "Tamam");
                return;
            }
            if (appBundle && !PlayerSettings.Android.useCustomKeystore)
            {
                EditorUtility.DisplayDialog("Sandık Devir", "Play Store paketi kendi imza anahtarınızla imzalanmalı. Project Settings > Player > Android > Publishing Settings bölümünden bir keystore seçin.", "Tamam");
                return;
            }
            EditorUserBuildSettings.buildAppBundle = appBundle;
            Directory.CreateDirectory("Builds/Android");
            string output = "Builds/Android/SandikDevir." + (appBundle ? "aab" : "apk");
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = BuildTarget.Android,
                options = BuildOptions.None,
            });
            if (report.summary.result == BuildResult.Succeeded)
            {
                Debug.Log("Sandık Devir: build ready at " + Path.GetFullPath(output));
                EditorUtility.RevealInFinder(output);
            }
            else Debug.LogError("Sandık Devir: build failed (" + report.summary.result + "). See the Console for the first error.");
        }
    }
}
