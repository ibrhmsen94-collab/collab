using System;
using UnityEngine;

namespace SandikDevir
{
    /// <summary>Offline synthesis of every sound in the game, so the project ships no audio files.</summary>
    public static class Synth
    {
        public const int SR = 44100;
        public enum Wave { Sine, Triangle, Square }
        public enum Filter { Low, Band, High }

        static readonly System.Random Rng = new System.Random(1234);

        public static AudioClip Make(string name, float seconds, Action<float[]> fill, float drive = 1.4f)
        {
            var d = new float[Mathf.CeilToInt(SR * seconds)];
            fill(d);
            // Soft saturation gives a fuller, "thicker" body without clipping.
            float norm = (float)Math.Tanh(drive);
            for (int i = 0; i < d.Length; i++) d[i] = (float)Math.Tanh(d[i] * drive) / norm * 0.92f;
            int fade = Mathf.Min(d.Length, SR / 200);
            for (int i = 0; i < fade; i++) d[d.Length - 1 - i] *= i / (float)fade;
            var clip = AudioClip.Create(name, d.Length, 1, SR, false);
            clip.SetData(d, 0);
            return clip;
        }

        /// <summary>Pitched voice with an exponential frequency sweep and exponential decay.</summary>
        public static void Tone(float[] d, float f0, float f1, float dur, float vol, Wave w = Wave.Sine, float at = 0f)
        {
            int start = (int)(at * SR), n = Mathf.Min((int)(dur * SR), d.Length - start);
            double phase = 0;
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)SR, k = t / dur;
                double f = f0 * Math.Pow(f1 / f0, k);
                phase += f / SR;
                double p = phase - Math.Floor(phase), s;
                switch (w)
                {
                    case Wave.Triangle: s = 4 * Math.Abs(p - 0.5) - 1; break;
                    case Wave.Square: s = p < 0.5 ? 0.7 : -0.7; break;
                    default: s = Math.Sin(2 * Math.PI * p); break;
                }
                float env = vol * Mathf.Min(1f, t / 0.004f) * Mathf.Exp(-9.2f * k);
                d[start + i] += (float)s * env;
            }
        }

        /// <summary>White noise through a sweeping state-variable filter.</summary>
        public static void Noise(float[] d, float dur, float vol, float f0, float f1, Filter type = Filter.Low, float q = 0.8f, float at = 0f)
        {
            int start = (int)(at * SR), n = Mathf.Min((int)(dur * SR), d.Length - start);
            float low = 0, band = 0, damp = 1f / Mathf.Max(0.5f, q);
            for (int i = 0; i < n; i++)
            {
                float k = i / (float)n;
                float fc = Mathf.Min(f0 * Mathf.Pow(f1 / f0, k), SR / 6.5f);
                float f = 2f * Mathf.Sin(Mathf.PI * fc / SR);
                float x = (float)(Rng.NextDouble() * 2 - 1);
                low += f * band;
                float high = x - low - damp * band;
                band += f * high;
                float y = type == Filter.Low ? low : type == Filter.Band ? band : high;
                d[start + i] += y * vol * Mathf.Exp(-9.2f * k);
            }
        }
    }

    /// <summary>Builds the clip bank once and plays it through a small voice pool.</summary>
    public class Sfx : MonoBehaviour
    {
        AudioSource[] voices;
        int next;
        AudioClip[] fire, wood, stone, plank, boom;
        AudioClip note, win, lose, click, empty;

        public void Init()
        {
            voices = new AudioSource[14];
            for (int i = 0; i < voices.Length; i++)
            {
                var s = gameObject.AddComponent<AudioSource>();
                s.playOnAwake = false;
                s.spatialBlend = 0f;
                voices[i] = s;
            }

            fire = new[]
            {
                Synth.Make("fire0", 0.6f, d => { Synth.Tone(d, 150, 30, 0.5f, 1f); Synth.Tone(d, 62, 27, 0.42f, 0.8f, Synth.Wave.Triangle); Synth.Noise(d, 0.32f, 0.75f, 1400, 140); Synth.Noise(d, 0.05f, 0.3f, 6000, 2800, Synth.Filter.High); }, 1.8f),
                Synth.Make("fire1", 0.6f, d => { Synth.Tone(d, 132, 28, 0.55f, 1f); Synth.Tone(d, 56, 25, 0.45f, 0.8f, Synth.Wave.Triangle); Synth.Noise(d, 0.36f, 0.7f, 1100, 120); Synth.Noise(d, 0.05f, 0.25f, 5200, 2400, Synth.Filter.High); }, 1.8f),
            };
            wood = new AudioClip[4];
            for (int i = 0; i < wood.Length; i++)
            {
                float f = 120 + i * 38;
                float c = 600 + i * 260;
                wood[i] = Synth.Make("wood" + i, 0.22f, d => { Synth.Tone(d, f, f * 0.55f, 0.16f, 0.6f, Synth.Wave.Triangle); Synth.Tone(d, f * 0.5f, f * 0.35f, 0.12f, 0.45f); Synth.Noise(d, 0.09f, 0.55f, c, 350, Synth.Filter.Band, 2.4f); });
            }
            stone = new AudioClip[3];
            for (int i = 0; i < stone.Length; i++)
            {
                float f = 78 + i * 12;
                stone[i] = Synth.Make("stone" + i, 0.3f, d => { Synth.Tone(d, f, 44, 0.26f, 0.85f); Synth.Noise(d, 0.13f, 0.5f, 520, 180); Synth.Noise(d, 0.04f, 0.25f, 3200, 1800, Synth.Filter.Band, 3f); }, 1.8f);
            }
            plank = new AudioClip[3];
            for (int i = 0; i < plank.Length; i++)
            {
                float f = 210 + i * 55;
                plank[i] = Synth.Make("plank" + i, 0.2f, d => { Synth.Tone(d, f, f * 0.7f, 0.12f, 0.45f, Synth.Wave.Square); Synth.Tone(d, f * 0.5f, f * 0.4f, 0.12f, 0.4f); Synth.Noise(d, 0.07f, 0.4f, 1700, 800, Synth.Filter.Band, 3f); });
            }
            boom = new[]
            {
                Synth.Make("boom0", 1.1f, d => { Synth.Tone(d, 90, 20, 1f, 1f); Synth.Tone(d, 48, 22, 0.8f, 0.9f, Synth.Wave.Triangle); Synth.Noise(d, 0.9f, 1f, 2400, 70); Synth.Noise(d, 0.18f, 0.45f, 5000, 1600, Synth.Filter.High); }, 2f),
                Synth.Make("boom1", 1.1f, d => { Synth.Tone(d, 80, 19, 1f, 1f); Synth.Tone(d, 44, 21, 0.85f, 0.9f, Synth.Wave.Triangle); Synth.Noise(d, 0.95f, 1f, 2000, 60); Synth.Noise(d, 0.2f, 0.4f, 4400, 1500, Synth.Filter.High); }, 2f),
            };
            note = Synth.Make("note", 0.3f, d => { Synth.Tone(d, 392, 392, 0.26f, 0.35f, Synth.Wave.Triangle); Synth.Tone(d, 784, 784, 0.14f, 0.12f); Synth.Tone(d, 196, 196, 0.2f, 0.18f); });
            win = Synth.Make("win", 1.0f, d =>
            {
                float[] fs = { 523, 659, 784, 1047, 1319 };
                for (int i = 0; i < fs.Length; i++) { Synth.Tone(d, fs[i], fs[i], 0.34f, 0.3f, Synth.Wave.Triangle, i * 0.1f); Synth.Tone(d, fs[i] / 2, fs[i] / 2, 0.34f, 0.18f, Synth.Wave.Sine, i * 0.1f); }
            });
            lose = Synth.Make("lose", 1.0f, d => { Synth.Tone(d, 330, 247, 0.35f, 0.35f, Synth.Wave.Triangle); Synth.Tone(d, 220, 110, 0.6f, 0.35f, Synth.Wave.Triangle, 0.28f); Synth.Tone(d, 110, 55, 0.6f, 0.35f, Synth.Wave.Sine, 0.28f); });
            click = Synth.Make("click", 0.08f, d => Synth.Tone(d, 620, 900, 0.06f, 0.25f));
            empty = Synth.Make("empty", 0.12f, d => Synth.Tone(d, 140, 90, 0.1f, 0.35f, Synth.Wave.Square));
        }

        void Play(AudioClip c, float vol = 1f, float pitchJitter = 0.05f, float pitch = 1f)
        {
            if (c == null || voices == null) return;
            var s = voices[next];
            next = (next + 1) % voices.Length;
            s.pitch = pitch * (1f + UnityEngine.Random.Range(-pitchJitter, pitchJitter));
            s.PlayOneShot(c, vol);
        }

        static AudioClip Pick(AudioClip[] a) => a[UnityEngine.Random.Range(0, a.Length)];

        public void Fire() => Play(Pick(fire), 1f, 0.04f);
        public void Boom() => Play(Pick(boom), 1f, 0.05f);
        public void Win() => Play(win, 0.9f, 0f);
        public void Lose() => Play(lose, 0.9f, 0f);
        public void Click() => Play(click, 0.6f, 0.02f);
        public void Empty() => Play(empty, 0.7f, 0f);

        /// <summary>Impact on a block; volume follows impact speed.</summary>
        public void Hit(BlockType t, float strength)
        {
            var bank = t == BlockType.Stone ? stone : t == BlockType.Plank ? plank : wood;
            Play(Pick(bank), Mathf.Clamp(strength, 0.12f, 1f), 0.08f);
        }

        /// <summary>Rising pentatonic note for each block that leaves the plinth in a combo.</summary>
        public void Fall(int combo)
        {
            int[] scale = { 0, 2, 4, 7, 9 };
            int semis = scale[combo % 5] + 12 * Mathf.Min(2, combo / 5);
            Play(note, 0.8f, 0f, Mathf.Pow(2f, semis / 12f));
        }
    }
}
