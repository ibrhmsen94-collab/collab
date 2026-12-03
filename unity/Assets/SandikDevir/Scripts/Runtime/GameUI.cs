using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace SandikDevir
{
    /// <summary>Full-screen invisible target behind the UI; a press on it fires the cannon.</summary>
    public class FirePad : MonoBehaviour, IPointerDownHandler
    {
        public Action<Vector2> OnPress;
        public void OnPointerDown(PointerEventData e) => OnPress?.Invoke(e.position);
    }

    /// <summary>uGUI built in code: HUD, start menu, settings sheet and result card.</summary>
    public class GameUI : MonoBehaviour
    {
        static readonly Color Ink = new Color(1f, 0.97f, 0.93f);
        static readonly Color InkDim = new Color(1f, 0.97f, 0.93f, 0.72f);
        static readonly Color Glass = new Color(0.09f, 0.09f, 0.26f, 0.78f);
        static readonly Color Track = new Color(1f, 1f, 1f, 0.12f);
        static readonly Color Accent = new Color(1f, 0.76f, 0.28f);
        static readonly Color AccentInk = new Color(0.18f, 0.11f, 0f);
        static readonly Color Veil = new Color(0.04f, 0.04f, 0.14f, 0.45f);

        public Action OnPlay, OnCloseSettings, OnCardButton, OnReset;
        public Action<int> OnDiff, OnLang, OnGfx;
        public Action<float> OnVolume;
        public Action<bool> OnVibration;
        public Action OnClick;
        public FirePad Pad { get; private set; }

        Font font;
        Sprite round;
        RectTransform safe;
        Rect lastSafe;
        Text level, score, balls, hint, cardTitle, cardText, cardBtn, resetLabel, vibLabel;
        GameObject menu, settings, card;
        Slider volume;
        Image vibKnobBg;
        RectTransform vibKnob;
        readonly List<(Text text, string key)> labels = new List<(Text, string)>();
        readonly List<(string group, int index, Image bg, Text label)> segs = new List<(string, int, Image, Text)>();
        Func<string> cardTitleFn, cardTextFn, cardBtnFn;

        public bool SettingsOpen => settings.activeSelf;

        public void Build()
        {
            font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            round = TexGen.RoundedSprite();

            if (FindFirstObjectByType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem", typeof(EventSystem));
#if ENABLE_INPUT_SYSTEM
                es.AddComponent<InputSystemUIInputModule>().AssignDefaultActions();
#else
                es.AddComponent<StandaloneInputModule>();
#endif
                es.transform.SetParent(transform, false);
            }

            var canvasGo = new GameObject("Canvas", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            canvasGo.transform.SetParent(transform, false);
            var canvas = canvasGo.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 10;
            var scaler = canvasGo.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080, 1920);
            scaler.matchWidthOrHeight = 0.5f;

            var padRt = Rect("FirePad", canvasGo.transform);
            Stretch(padRt);
            var padImg = padRt.gameObject.AddComponent<Image>();
            padImg.color = new Color(0, 0, 0, 0);
            Pad = padRt.gameObject.AddComponent<FirePad>();

            safe = Rect("SafeArea", canvasGo.transform);
            ApplySafeArea();

            BuildHud();
            BuildMenu();
            BuildSettings();
            BuildCard();
            settings.SetActive(false);
            card.SetActive(false);
            Relabel();
        }

        void Update()
        {
            if (safe != null && Screen.safeArea != lastSafe) ApplySafeArea();
        }

        void ApplySafeArea()
        {
            lastSafe = Screen.safeArea;
            if (Screen.width <= 0 || Screen.height <= 0) return;
            safe.anchorMin = new Vector2(lastSafe.xMin / Screen.width, lastSafe.yMin / Screen.height);
            safe.anchorMax = new Vector2(lastSafe.xMax / Screen.width, lastSafe.yMax / Screen.height);
            safe.offsetMin = safe.offsetMax = Vector2.zero;
        }

        // ---------- building blocks ----------

        static RectTransform Rect(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        static void Stretch(RectTransform rt)
        {
            rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
        }

        Image Box(Transform parent, string name, Color c)
        {
            var rt = Rect(name, parent);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = round;
            img.type = Image.Type.Sliced;
            img.color = c;
            return img;
        }

        Text Label(Transform parent, string key, int size, Color c, FontStyle style = FontStyle.Normal, TextAnchor align = TextAnchor.MiddleCenter)
        {
            var rt = Rect("Text", parent);
            var t = rt.gameObject.AddComponent<Text>();
            t.font = font;
            t.fontSize = size;
            t.fontStyle = style;
            t.color = c;
            t.alignment = align;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            t.raycastTarget = false;
            if (key != null) labels.Add((t, key));
            return t;
        }

        static LayoutElement Size(Component c, float minH = -1, float prefH = -1, float flexW = -1, float prefW = -1)
        {
            if (!c.gameObject.TryGetComponent<LayoutElement>(out var le)) le = c.gameObject.AddComponent<LayoutElement>();
            if (minH >= 0) le.minHeight = minH;
            if (prefH >= 0) le.preferredHeight = prefH;
            if (flexW >= 0) le.flexibleWidth = flexW;
            if (prefW >= 0) le.preferredWidth = prefW;
            return le;
        }

        Button Btn(Transform parent, string key, Color bg, Color fg, int size, float height, Action onClick, FontStyle style = FontStyle.Bold)
        {
            var img = Box(parent, "Button", bg);
            var b = img.gameObject.AddComponent<Button>();
            var colors = b.colors;
            colors.highlightedColor = new Color(1, 1, 1, 0.95f);
            colors.pressedColor = new Color(0.85f, 0.85f, 0.85f, 1f);
            b.colors = colors;
            b.onClick.AddListener(() => { OnClick?.Invoke(); onClick?.Invoke(); });
            var t = Label(img.transform, key, size, fg, style);
            Stretch(t.rectTransform);
            Size(img, height, height);
            return b;
        }

        RectTransform Sheet(Transform parent, string name, out GameObject root)
        {
            var veil = Box(parent, name, Veil);
            veil.sprite = null;
            veil.type = Image.Type.Simple;
            Stretch(veil.rectTransform);
            root = veil.gameObject;

            var sheet = Box(veil.transform, "Sheet", Glass);
            var rt = sheet.rectTransform;
            rt.anchorMin = rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(860, 0);
            var v = sheet.gameObject.AddComponent<VerticalLayoutGroup>();
            v.padding = new RectOffset(56, 56, 56, 56);
            v.spacing = 30;
            v.childControlWidth = v.childControlHeight = true;
            v.childForceExpandWidth = true;
            v.childForceExpandHeight = false;
            var fit = sheet.gameObject.AddComponent<ContentSizeFitter>();
            fit.verticalFit = ContentSizeFitter.FitMode.PreferredSize;
            return rt;
        }

        Text Caption(Transform parent, string key)
        {
            var t = Label(parent, key, 32, InkDim, FontStyle.Normal, TextAnchor.LowerLeft);
            Size(t, 40, 40);
            return t;
        }

        void Segmented(Transform parent, string group, string[] keys, bool rawLabels, Action<int> onPick)
        {
            var bg = Box(parent, "Segmented " + group, Track);
            Size(bg, 104, 104);
            var h = bg.gameObject.AddComponent<HorizontalLayoutGroup>();
            h.padding = new RectOffset(8, 8, 8, 8);
            h.spacing = 8;
            h.childControlWidth = h.childControlHeight = true;
            h.childForceExpandWidth = h.childForceExpandHeight = true;
            for (int i = 0; i < keys.Length; i++)
            {
                int index = i;
                var b = Btn(bg.transform, rawLabels ? null : keys[i], Color.clear, Ink, 38, 88, () => onPick(index), FontStyle.Normal);
                var label = b.GetComponentInChildren<Text>();
                if (rawLabels) label.text = keys[i];
                segs.Add((group, i, b.GetComponent<Image>(), label));
            }
        }

        public void SetSegment(string group, int selected)
        {
            foreach (var s in segs)
            {
                if (s.group != group) continue;
                bool on = s.index == selected;
                s.bg.color = on ? Accent : Color.clear;
                s.label.color = on ? AccentInk : Ink;
                s.label.fontStyle = on ? FontStyle.Bold : FontStyle.Normal;
            }
        }

        // ---------- screens ----------

        void BuildHud()
        {
            var bar = Rect("HUD", safe);
            bar.anchorMin = new Vector2(0, 1); bar.anchorMax = new Vector2(1, 1);
            bar.pivot = new Vector2(0.5f, 1);
            bar.sizeDelta = new Vector2(-72, 150);
            bar.anchoredPosition = new Vector2(0, -32);
            var h = bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            h.spacing = 20;
            h.childControlWidth = h.childControlHeight = true;
            h.childForceExpandWidth = false;
            h.childForceExpandHeight = true;

            level = Chip(bar, "level", Ink, TextAnchor.MiddleLeft);
            score = Chip(bar, "score", Ink, TextAnchor.MiddleLeft);
            var spacer = Rect("Spacer", bar);
            Size(spacer, -1, -1, 1);
            balls = Chip(bar, "balls", Accent, TextAnchor.MiddleRight);

            var gear = Btn(bar, null, Glass, Ink, 64, 150, OpenSettings);
            Size(gear, -1, -1, -1, 150);
            for (int i = -1; i <= 1; i++)
            {
                var line = Box(gear.transform, "Line", Ink).rectTransform;
                line.anchorMin = line.anchorMax = new Vector2(0.5f, 0.5f);
                line.sizeDelta = new Vector2(i == 0 ? 56 : 70, 10);
                line.anchoredPosition = new Vector2(0, i * 24);
                line.GetComponent<Image>().raycastTarget = false;
            }

            hint = Label(safe, "hint", 46, Ink);
            hint.gameObject.AddComponent<Shadow>().effectColor = new Color(0, 0, 0, 0.55f);
            var hr = hint.rectTransform;
            hr.anchorMin = new Vector2(0, 1); hr.anchorMax = new Vector2(1, 1);
            hr.pivot = new Vector2(0.5f, 1);
            hr.sizeDelta = new Vector2(-96, 140);
            hr.anchoredPosition = new Vector2(0, -210);
            hint.gameObject.SetActive(false);
        }

        Text Chip(Transform parent, string key, Color valueColor, TextAnchor align)
        {
            var box = Box(parent, "Chip " + key, Glass);
            Size(box, -1, -1, -1, 220);
            var v = box.gameObject.AddComponent<VerticalLayoutGroup>();
            v.padding = new RectOffset(34, 34, 18, 18);
            v.childControlWidth = v.childControlHeight = true;
            v.childForceExpandHeight = false;
            Size(Label(box.transform, key, 28, InkDim, FontStyle.Normal, align), 36, 36);
            var value = Label(box.transform, null, 64, valueColor, FontStyle.Bold, align);
            value.text = "0";
            Size(value, 76, 76);
            return value;
        }

        void BuildMenu()
        {
            var sheet = Sheet(safe, "Menu", out menu);
            var title = Label(sheet, "title", 104, Ink, FontStyle.Bold);
            Size(title, 130, 130);
            Size(Label(sheet, "tag", 42, InkDim), 60, 60);
            Caption(sheet, "diff");
            Segmented(sheet, "diff", new[] { "easy", "normal", "hard" }, false, i => OnDiff?.Invoke(i));
            Btn(sheet, "play", Accent, AccentInk, 54, 136, () => OnPlay?.Invoke());
            Btn(sheet, "settings", Track, Ink, 44, 116, OpenSettings, FontStyle.Normal);
        }

        void BuildSettings()
        {
            var sheet = Sheet(safe, "Settings", out settings);
            Size(Label(sheet, "settings", 70, Ink, FontStyle.Bold), 96, 96);
            Caption(sheet, "diff");
            Segmented(sheet, "diff", new[] { "easy", "normal", "hard" }, false, i => OnDiff?.Invoke(i));
            Caption(sheet, "lang");
            Segmented(sheet, "lang", Loc.Langs, true, i => OnLang?.Invoke(i));
            Caption(sheet, "gfx");
            Segmented(sheet, "gfx", new[] { "high", "low" }, false, i => OnGfx?.Invoke(i));
            Caption(sheet, "sound");
            volume = MakeSlider(sheet);
            volume.onValueChanged.AddListener(v => OnVolume?.Invoke(v));

            var row = Rect("Vibration", sheet);
            Size(row, 96, 96);
            var rh = row.gameObject.AddComponent<HorizontalLayoutGroup>();
            rh.childControlWidth = rh.childControlHeight = true;
            rh.childForceExpandWidth = false;
            rh.childForceExpandHeight = true;
            var cap = Label(row, "vib", 32, InkDim, FontStyle.Normal, TextAnchor.MiddleLeft);
            Size(cap, -1, -1, 1);
            vibKnobBg = Box(row, "Switch", Track);
            Size(vibKnobBg, -1, -1, -1, 150);
            var sw = vibKnobBg.gameObject.AddComponent<Button>();
            sw.onClick.AddListener(() => { OnClick?.Invoke(); OnVibration?.Invoke(!Prefs.Vib); });
            vibKnob = Box(vibKnobBg.transform, "Knob", Ink).rectTransform;
            vibKnob.anchorMin = vibKnob.anchorMax = new Vector2(0, 0.5f);
            vibKnob.sizeDelta = new Vector2(76, 76);
            vibLabel = Label(row, null, 30, InkDim);
            Size(vibLabel, -1, -1, -1, 110);

            var reset = Btn(sheet, "reset", Track, Ink, 40, 112, () => OnReset?.Invoke(), FontStyle.Normal);
            resetLabel = reset.GetComponentInChildren<Text>();
            Btn(sheet, "close", Accent, AccentInk, 50, 128, () => OnCloseSettings?.Invoke());
        }

        Slider MakeSlider(Transform parent)
        {
            var root = Rect("Volume", parent);
            Size(root, 80, 80);
            var bg = Box(root, "Track", Track);
            var br = bg.rectTransform;
            br.anchorMin = new Vector2(0, 0.5f); br.anchorMax = new Vector2(1, 0.5f);
            br.sizeDelta = new Vector2(0, 26);
            var fillArea = Rect("Fill Area", root);
            fillArea.anchorMin = new Vector2(0, 0.5f); fillArea.anchorMax = new Vector2(1, 0.5f);
            fillArea.sizeDelta = new Vector2(0, 26);
            var fill = Box(fillArea, "Fill", Accent);
            fill.rectTransform.sizeDelta = Vector2.zero;
            var handleArea = Rect("Handle Area", root);
            Stretch(handleArea);
            handleArea.offsetMin = new Vector2(30, 0); handleArea.offsetMax = new Vector2(-30, 0);
            var handle = Box(handleArea, "Handle", Ink);
            handle.rectTransform.sizeDelta = new Vector2(64, 64);
            var s = root.gameObject.AddComponent<Slider>();
            s.fillRect = fill.rectTransform;
            s.handleRect = handle.rectTransform;
            s.targetGraphic = handle;
            s.minValue = 0; s.maxValue = 1;
            return s;
        }

        void BuildCard()
        {
            var sheet = Sheet(safe, "Card", out card);
            cardTitle = Label(sheet, null, 72, Ink, FontStyle.Bold);
            Size(cardTitle, 100, 100);
            cardText = Label(sheet, null, 42, InkDim);
            Size(cardText, 64, 64);
            var b = Btn(sheet, null, Accent, AccentInk, 52, 132, () => OnCardButton?.Invoke());
            cardBtn = b.GetComponentInChildren<Text>();
        }

        // ---------- state ----------

        void OpenSettings()
        {
            volume.SetValueWithoutNotify(Prefs.Vol);
            ShowVibration(Prefs.Vib);
            resetLabel.text = Loc.Get("reset");
            settings.SetActive(true);
            settings.transform.SetAsLastSibling();
        }

        public void CloseSettings() => settings.SetActive(false);

        public void ShowVibration(bool on)
        {
            vibKnobBg.color = on ? Accent : Track;
            vibKnob.anchoredPosition = new Vector2(on ? 112 : 38, 0);
            vibLabel.text = Loc.Get(on ? "on" : "off");
        }

        public void ShowResetDone() => resetLabel.text = Loc.Get("resetOk");
        public void ShowMenu(bool on) => menu.SetActive(on);
        public void ShowHint(bool on) => hint.gameObject.SetActive(on);
        public bool HintVisible => hint.gameObject.activeSelf;

        public void SetHud(int lvl, int sc, int b)
        {
            level.text = lvl.ToString();
            score.text = sc.ToString();
            balls.text = b.ToString();
        }

        public void ShowCard(Func<string> title, Func<string> text, Func<string> button)
        {
            cardTitleFn = title; cardTextFn = text; cardBtnFn = button;
            FillCard();
            card.SetActive(true);
            card.transform.SetAsLastSibling();
        }

        void FillCard()
        {
            if (cardTitleFn == null) return;
            cardTitle.text = cardTitleFn();
            cardText.text = cardTextFn();
            cardBtn.text = cardBtnFn();
        }

        public void HideCard() => card.SetActive(false);

        public void Relabel()
        {
            foreach (var (text, key) in labels) text.text = Loc.Get(key);
            SetSegment("diff", Prefs.Diff);
            SetSegment("lang", Prefs.Lang);
            SetSegment("gfx", Prefs.Gfx);
            if (settings != null && settings.activeSelf) ShowVibration(Prefs.Vib);
            if (card != null && card.activeSelf) FillCard();
        }
    }
}
