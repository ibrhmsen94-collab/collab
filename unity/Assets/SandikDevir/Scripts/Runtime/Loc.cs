using System.Collections.Generic;
using UnityEngine;

namespace SandikDevir
{
    /// <summary>Turkish / English / German strings. Index order matches <see cref="Langs"/>.</summary>
    public static class Loc
    {
        public static readonly string[] Langs = { "TR", "EN", "DE" };

        static readonly Dictionary<string, string[]> T = new Dictionary<string, string[]>
        {
            { "title",    new[] { "Sandık Devir", "Crate Topple", "Kistensturz" } },
            { "tag",      new[] { "Topu ateşle, kaideyi temizle.", "Fire the cannon and clear the plinth.", "Feuere die Kanone ab und räume den Sockel." } },
            { "play",     new[] { "Oyna", "Play", "Spielen" } },
            { "settings", new[] { "Ayarlar", "Settings", "Einstellungen" } },
            { "diff",     new[] { "Zorluk", "Difficulty", "Schwierigkeit" } },
            { "easy",     new[] { "Kolay", "Easy", "Leicht" } },
            { "normal",   new[] { "Normal", "Normal", "Normal" } },
            { "hard",     new[] { "Zor", "Hard", "Schwer" } },
            { "lang",     new[] { "Dil", "Language", "Sprache" } },
            { "gfx",      new[] { "Grafik", "Graphics", "Grafik" } },
            { "high",     new[] { "Yüksek", "High", "Hoch" } },
            { "low",      new[] { "Düşük", "Low", "Niedrig" } },
            { "sound",    new[] { "Ses", "Sound", "Ton" } },
            { "vib",      new[] { "Titreşim", "Vibration", "Vibration" } },
            { "on",       new[] { "Açık", "On", "An" } },
            { "off",      new[] { "Kapalı", "Off", "Aus" } },
            { "reset",    new[] { "İlerlemeyi sıfırla", "Reset progress", "Fortschritt zurücksetzen" } },
            { "resetOk",  new[] { "İlerleme sıfırlandı", "Progress reset", "Fortschritt zurückgesetzt" } },
            { "close",    new[] { "Tamam", "Done", "Fertig" } },
            { "level",    new[] { "BÖLÜM", "LEVEL", "LEVEL" } },
            { "score",    new[] { "PUAN", "SCORE", "PUNKTE" } },
            { "balls",    new[] { "TOP", "BALLS", "KUGELN" } },
            { "hint",     new[] { "Sandığa dokun, top oraya ateşlensin", "Tap a crate to fire at it", "Tippe auf eine Kiste, um zu feuern" } },
            { "win",      new[] { "Bölüm {n} temiz!", "Level {n} cleared!", "Level {n} geschafft!" } },
            { "bonus",    new[] { "Artan {k} top için +{b} puan.", "+{b} points for {k} balls left.", "+{b} Punkte für {k} übrige Kugeln." } },
            { "last",     new[] { "Son topla bitirdin.", "Finished with the last ball.", "Mit der letzten Kugel geschafft." } },
            { "next",     new[] { "Sonraki bölüm", "Next level", "Nächstes Level" } },
            { "loseT",    new[] { "Top bitti", "Out of balls", "Keine Kugeln mehr" } },
            { "lose",     new[] { "Kaidede {n} parça kaldı.", "{n} pieces still on the plinth.", "Noch {n} Teile auf dem Sockel." } },
            { "retry",    new[] { "Tekrar dene", "Try again", "Nochmal" } },
        };

        public static int Lang;

        public static string Get(string key)
        {
            return T.TryGetValue(key, out var v) ? v[Mathf.Clamp(Lang, 0, 2)] : key;
        }

        public static string Get(string key, string name, object value)
        {
            return Get(key).Replace("{" + name + "}", value.ToString());
        }

        public static string Get(string key, string n1, object v1, string n2, object v2)
        {
            return Get(key, n1, v1).Replace("{" + n2 + "}", v2.ToString());
        }

        public static int FromSystem()
        {
            switch (Application.systemLanguage)
            {
                case SystemLanguage.Turkish: return 0;
                case SystemLanguage.German: return 2;
                default: return 1;
            }
        }
    }

    /// <summary>Saved settings and progress, validated on load.</summary>
    public static class Prefs
    {
        const string P = "sandikdevir.";
        public static int Lang, Diff = 1, Gfx, Level = 1, Score;
        public static float Vol = 0.8f;
        public static bool Vib = true;

        public static void Load()
        {
            Lang = PlayerPrefs.HasKey(P + "lang") ? Mathf.Clamp(PlayerPrefs.GetInt(P + "lang"), 0, 2) : Loc.FromSystem();
            Diff = Mathf.Clamp(PlayerPrefs.GetInt(P + "diff", 1), 0, 2);
            Gfx = Mathf.Clamp(PlayerPrefs.GetInt(P + "gfx", 0), 0, 1);
            Vol = Mathf.Clamp01(PlayerPrefs.GetFloat(P + "vol", 0.8f));
            Vib = PlayerPrefs.GetInt(P + "vib", 1) != 0;
            Level = Mathf.Clamp(PlayerPrefs.GetInt(P + "level", 1), 1, 9999);
            Score = Mathf.Clamp(PlayerPrefs.GetInt(P + "score", 0), 0, 999999999);
            Loc.Lang = Lang;
        }

        public static void Save()
        {
            PlayerPrefs.SetInt(P + "lang", Lang);
            PlayerPrefs.SetInt(P + "diff", Diff);
            PlayerPrefs.SetInt(P + "gfx", Gfx);
            PlayerPrefs.SetFloat(P + "vol", Vol);
            PlayerPrefs.SetInt(P + "vib", Vib ? 1 : 0);
            PlayerPrefs.SetInt(P + "level", Level);
            PlayerPrefs.SetInt(P + "score", Score);
            PlayerPrefs.Save();
        }
    }

    /// <summary>Per-difficulty tuning: Easy, Normal, Hard.</summary>
    public static class Difficulty
    {
        public static readonly float[] BallFactor = { 1.07f, 0.77f, 0.57f };
        public static readonly float[] BallMass = { 5f, 4f, 3.5f };
        public static readonly float[] Points = { 1f, 1.5f, 2f };
        public static readonly float[] HeavyChance = { 0.10f, 0.14f, 0.20f };
    }
}
