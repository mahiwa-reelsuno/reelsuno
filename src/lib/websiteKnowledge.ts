import type {
  DashboardSection,
  ReelProject,
  ServerCapabilityStatus,
} from '../types/reel';
import {
  EMOTION_LIST,
  HINDI_FONT_OPTIONS,
  PARTICLE_OPTIONS,
  REEL_TEMPLATES,
  TEXT_ANIMATION_OPTIONS,
} from './creativeDirector';
import { MUSIC_CATEGORIES, ROYALTY_FREE_LIBRARY } from './musicEngine';

export interface WebsiteSectionDoc {
  id: DashboardSection | 'timeline' | 'export' | 'floating-bot';
  label: string;
  hindi: string;
  purpose: string;
  keyControls: string[];
  aliases: string[];
}

export const WEBSITE_SECTIONS: WebsiteSectionDoc[] = [
  {
    id: 'home',
    label: 'Studio Home',
    hindi: 'स्टूडियो होम',
    purpose: 'Mobile-first studio overview with active reel resume, quick New Shayari Reel / Ask AI shortcuts, studio tools, and recent projects.',
    keyControls: [
      'Continue editing active reel',
      'New Shayari Reel & Ask ReelSuno AI buttons',
      'Horizontal studio tools & recent saved reels',
    ],
    aliases: ['home', 'start', 'overview', 'dashboard', 'hub'],
  },
  {
    id: 'maker',
    label: 'Shayari Reel Maker',
    hindi: 'शायरी रील मेकर',
    purpose: 'Write or paste Hindi/Hinglish Shayari, choose mood (or AI Auto), pick from 30 templates, upload background photos/videos, and generate a complete 9:16 reel.',
    keyControls: [
      'Shayari text editor & sample theme loader',
      'Mood selector (17 moods + Auto per-line emotion)',
      '30 cinematic templates + AI Auto',
      'Duration (15s, 30s, 45s, 60s) & Resolution (720p, 1080p)',
      'Create My Reel with AI button & live 9:16 preview',
    ],
    aliases: ['maker', 'home', 'shayari', 'reel maker', 'create', 'banao', 'shuru'],
  },
  {
    id: 'kinetic',
    label: 'Kinetic AI Director',
    hindi: 'काइनेटिक डायरेक्टर',
    purpose: 'Fine-tune line-by-line and word-by-word kinetic typography acting, anchor emphasis, motion paths, exits, pauses, and scene lighting.',
    keyControls: [
      'Line & word importance inspector (anchor, lead, support, whisper)',
      '18 kinetic word motion styles & 8 exit styles',
      'Visual silence & pause timing around spoken phrases',
      'Auto-plan kinetic acting button',
    ],
    aliases: ['kinetic', 'word', 'animation', 'acting', 'line', 'typography'],
  },
  {
    id: 'music',
    label: 'Music & Audio Studio',
    hindi: 'म्यूज़िक स्टूडियो',
    purpose: 'Browse 20 built-in royalty-free tracks across 11 moods, upload your own MP3/WAV/M4A with beat/BPM analysis, trim, fade, and manage your private saved music library.',
    keyControls: [
      'Upload Music (MP3 / WAV / M4A) with automatic BPM & beat detection',
      'Open YouTube Audio Library link for licensed MP3 downloads',
      'Music Volume, Voice Volume, Fade In/Out, Trim Start/End, Loop & Auto-Duck Under Voice',
      'Built-in Royalty-Free Studio Library & Private Saved Music Library',
    ],
    aliases: ['music', 'audio', 'song', 'gaana', 'beat', 'bpm', 'volume', 'youtube'],
  },
  {
    id: 'voice',
    label: 'Voice Upload Studio',
    hindi: 'आवाज़ अपलोड',
    purpose: 'Upload recorded Shayari voiceover (MP3/WAV/M4A), analyze speech phrases, pauses, speaking WPM, and sync Shayari subtitles so text waits for your voice.',
    keyControls: [
      'Upload voice recording with speech phrase & pause detection',
      'Optional speech transcript capture & timing offset',
      'Voice speed, volume & auto-sync with Shayari lines',
      'Save reusable voice clips to My Audio',
    ],
    aliases: ['voice', 'awaaz', 'awaz', 'recite', 'mic', 'recording', 'speech'],
  },
  {
    id: 'library',
    label: 'Templates & Effects',
    hindi: 'टेम्पलेट व इफ़ेक्ट्स',
    purpose: 'Manage background slides/photos/videos, toggle 5 cinema lighting layers (Light Sweep, Text Reflection, Lens Flare, Light Rays, Glow Breathing), 18 particle types, and stock photo search if configured.',
    keyControls: [
      'Background photo/video slide uploader & gradient backdrops',
      'Cinema lighting toggles: Light Sweep, Text Shine, Lens Flare, Light Rays, Glow Breathing',
      'Particle selector (Rose Petals, Rain, Embers, Broken Glass, Fireflies, etc.) & intensity slider',
      'Pexels portrait photo search (when configured on server)',
    ],
    aliases: ['library', 'effect', 'effects', 'template', 'templates', 'particle', 'background', 'photo', 'glow', 'flare'],
  },
  {
    id: 'assistant',
    label: 'Creative Assistant',
    hindi: 'क्रिएटिव असिस्टेंट',
    purpose: 'ChatGPT-style conversational assistant for Hindi, Hinglish, and English Shayari writing, reel direction, direct editor edits, attachment import, and conversation history.',
    keyControls: [
      'Natural Hindi/Hinglish/English chat with New Chat & conversation history',
      'Upload Shayari text (.txt/.md) or audio (.mp3/.wav/.m4a) directly in chat',
      'Optional opt-in voice-to-text microphone input',
    ],
    aliases: ['assistant', 'chat', 'helper', 'ai'],
  },
  {
    id: 'projects',
    label: 'My Saved Reels',
    hindi: 'मेरे प्रोजेक्ट्स',
    purpose: 'Access your saved projects, rendered MP4/WebM video downloads, saved voice clips (My Audio), and Favourite Shayari collection.',
    keyControls: [
      'Saved Projects (Open, Duplicate, Delete, Sync to Firebase)',
      'Rendered Videos (Play & re-download exported reels)',
      'My Audio & Favourite Shayari tabs',
    ],
    aliases: ['projects', 'saved', 'downloads', 'history', 'favorites', 'favourite', 'reels'],
  },
  {
    id: 'learning',
    label: 'My Preferences',
    hindi: 'मेरी पसंद',
    purpose: 'View and edit your saved default font, text animation, colors, audio mix, learned template/effect memory, pause/resume learning, export/import JSON, and sync to Firebase.',
    keyControls: [
      'Apply Saved Creative Defaults toggle & Learning Memory Active/Paused toggle',
      'Saved Default Settings & Approved Memory Rules',
      'Feedback History, Export/Import JSON & Sync to Account',
    ],
    aliases: ['learning', 'preferences', 'pasand', 'memory', 'defaults', 'json'],
  },
  {
    id: 'account',
    label: 'Account Settings',
    hindi: 'अकाउंट सेटिंग्स',
    purpose: 'Sign in with Google or Email/Password (Firebase), verify cloud database status, and configure default export resolution, duration, low-end optimization, and Hindi tips.',
    keyControls: [
      'Google & Email Sign-In / Sign-Out & Password Reset',
      'Verify Firebase Firestore Access diagnostic',
      'Default 720p/1080p resolution, duration, Low-End Device Optimization & Hindi Tips toggle',
    ],
    aliases: ['account', 'login', 'sign in', 'signup', 'settings', 'profile', 'firebase'],
  },
  {
    id: 'timeline',
    label: 'Timeline Editor',
    hindi: 'टाइमलाइन',
    purpose: 'Top-bar Timeline button opens frame-accurate slide duration, transition, and subtitle timing editor alongside the live preview.',
    keyControls: ['Slide trim & duration adjustments', 'Subtitle start/end cue editor', 'Proceed to Render button'],
    aliases: ['timeline', 'cut', 'trim', 'subtitle timing'],
  },
  {
    id: 'export',
    label: 'Download 9:16 Video',
    hindi: 'वीडियो डाउनलोड',
    purpose: 'Render the active 9:16 reel in browser at 720p or 1080p (H.264 MP4 via WebCodecs or FFmpeg WASM, with WebM fallback) and save to Rendered Videos.',
    keyControls: ['720p / 1080p resolution switch', 'Create & Download Video button', 'Local MP4 playback & caption/hashtag copy'],
    aliases: ['export', 'download', 'mp4', 'render', 'video'],
  },
];

export interface WebsiteSnapshot {
  templateCount: number;
  emotionCount: number;
  animationCount: number;
  particleCount: number;
  fontCount: number;
  musicTrackCount: number;
  musicMoodCount: number;
  visualEffectLayers: string[];
  durations: number[];
  resolutions: string[];
}

export function getWebsiteFeatureSnapshot(): WebsiteSnapshot {
  return {
    templateCount: REEL_TEMPLATES.length,
    emotionCount: EMOTION_LIST.length,
    animationCount: TEXT_ANIMATION_OPTIONS.length,
    particleCount: PARTICLE_OPTIONS.length,
    fontCount: HINDI_FONT_OPTIONS.length,
    musicTrackCount: ROYALTY_FREE_LIBRARY.length,
    musicMoodCount: MUSIC_CATEGORIES.length,
    visualEffectLayers: [
      'Moving Light Sweep',
      'Text Shine & Reflection',
      'Lens Flare',
      'Light Rays',
      'Glow Breathing',
    ],
    durations: [15, 30, 45, 60],
    resolutions: ['720p (720×1280)', '1080p (1080×1920)'],
  };
}

export function getActualLimitationsSummary(capabilities: ServerCapabilityStatus): string[] {
  const limits: string[] = [];
  if (!capabilities.aiProviderConfigured) {
    limits.push(
      'External AI writing (GPT / Gemini) is not configured on the server right now, so open-ended AI chat and AI Shayari generation are unavailable — deterministic reel editing commands still work.'
    );
  }
  if (capabilities.chatgptOAuthSupported === false) {
    limits.push(
      'Personal ChatGPT account sign-in is not available for third-party web apps (requires official OpenAI partner OAuth credentials).'
    );
  }
  if (!capabilities.youtubeApiConfigured) {
    limits.push(
      'YouTube Data API search key is not configured on the server, so music discovery provides direct YouTube search links and ReelSuno’s built-in Royalty-Free library instead of live YouTube API search results.'
    );
  }
  limits.push(
    'YouTube links cannot be ripped or converted into MP3/MP4 audio exports — to include external music in your exported video, upload an MP3/WAV/M4A file you own or downloaded legitimately (e.g., from YouTube Audio Library).'
  );
  if (!capabilities.imageSearchConfigured) {
    limits.push(
      'Stock photo search (Pexels) is not configured on the server; you can upload your own JPG/PNG/WEBP/MP4 backgrounds or use the 30 built-in templates and gradient backdrops.'
    );
  }
  return limits;
}

export function getContextSuggestedQuestions(params: {
  activeSection: DashboardSection;
  studioPanelMode: 'default' | 'timeline' | 'export';
  project: ReelProject;
  isHindiOrHinglish?: boolean;
}): string[] {
  const { activeSection, studioPanelMode, project } = params;

  if (studioPanelMode === 'export') {
    return [
      'MP4 export mein kitna time lagta hai?',
      'Meri last reel mein kaunsa music tha?',
      '720p aur 1080p mein kya fark hai?',
      'ReelSuno kaise kaam karta hai?',
    ];
  }

  if (studioPanelMode === 'timeline') {
    return [
      'Is line par fade animation lagao',
      'Music thoda kam karo',
      'Ab aage kya karoon?',
      'Export kaise karein?',
    ];
  }

  switch (activeSection) {
    case 'kinetic':
      return [
        'Is line par fade animation lagao',
        'Letter by letter animation lagao',
        'Meri shayari ke liye kya achha rahega?',
        'Golden glow lagao',
      ];
    case 'music':
      return [
        'Meri shayari ke liye music suggest karo',
        'Music thoda kam karo',
        'Music ko voice ke neeche rakho',
        'Meri last reel mein kaunsa music tha?',
      ];
    case 'voice':
      return [
        'Voice volume badhao',
        'Music ko voice ke neeche rakho',
        'Voice sync kaise karein?',
        'Ab aage kya karoon?',
      ];
    case 'library':
      return [
        'Royal Rajasthan template apply karo',
        'Light sweep add karo',
        'Rain particles kam karo',
        'Meri shayari ke liye kaunsa template achha rahega?',
      ];
    case 'projects':
    case 'learning':
    case 'account':
      return [
        'Maine pichli baar kaunsi shayari banayi thi?',
        'Pichli baar tumne kya changes kiye the?',
        'Meri saved preferences kya hain?',
        'ReelSuno kaise kaam karta hai?',
      ];
    case 'maker':
    case 'assistant':
    default:
      if (!project.shayariText.trim()) {
        return [
          'ReelSuno kaise kaam karta hai?',
          'Maine pehle kya banaya tha?',
          'Royal Rajasthan template apply karo',
          'Meri shayari ke liye music suggest karo',
        ];
      }
      return [
        'Meri shayari ke liye kya achha rahega?',
        'Music thoda kam karo',
        'Golden glow lagao',
        'Maine pichli baar kaunsi shayari banayi thi?',
      ];
  }
}

export function answerWebsiteQuestion(params: {
  query: string;
  activeSection: DashboardSection;
  studioPanelMode: 'default' | 'timeline' | 'export';
  project: ReelProject;
  capabilities: ServerCapabilityStatus;
  preferHinglish: boolean;
}): { matched: boolean; replyText: string } {
  const low = params.query.trim().toLowerCase();
  const snap = getWebsiteFeatureSnapshot();
  const hinglish = params.preferHinglish;

  // 1. "What can I do next?" / current workflow step
  if (
    /(what next|kya karoon|kya karu|aage kya|next step|ab kya|guide me)/.test(low)
  ) {
    const steps: string[] = [];
    if (!params.project.shayariText.trim()) {
      steps.push(
        hinglish
          ? '1. Shayari Reel Maker mein apni Hindi ya Hinglish shayari likhein ya paste karein.'
          : '1. Write or paste your Hindi/Hinglish Shayari in Shayari Reel Maker.'
      );
    } else if (!params.project.kineticPlan || params.project.kineticPlan.length === 0) {
      steps.push(
        hinglish
          ? '1. "Create My Reel with AI" dabayein ya mujhe bolkar template aur mood set karwaayein.'
          : '1. Click "Create My Reel with AI" in Shayari Reel Maker to generate timed scenes and animations.'
      );
    } else {
      steps.push(
        hinglish
          ? '1. Aapka text aur animation ready hai — aap Kinetic AI Director mein kisi bhi line ko fine-tune kar sakte hain.'
          : '1. Your Shayari and kinetic text plan are ready — fine-tune any line in Kinetic AI Director if needed.'
      );
    }

    if (params.project.voiceover.source === 'none') {
      steps.push(
        hinglish
          ? '2. Agar apni awaaz daalni ho toh sidebar se "Voice Upload" kholkar audio upload karein.'
          : '2. Optional: Open Voice Upload from the sidebar to attach your own Shayari voiceover.'
      );
    }
    if (params.project.music.source === 'none') {
      steps.push(
        hinglish
          ? '3. "Music & Audio" tab se built-in track chunein ya apna MP3/WAV upload karein.'
          : '3. Open Music & Audio to pick a built-in royalty-free track or upload your own MP3/WAV.'
      );
    }
    steps.push(
      hinglish
        ? '4. Sab sahi lagne par top bar se "Save" aur "Download" (720p/1080p MP4) par click karein.'
        : '4. When the live 9:16 preview looks good, click Save and Download (720p or 1080p MP4).'
    );
    return {
      matched: true,
      replyText: steps.join('\n'),
    };
  }

  // 2. Limitations / capabilities / what is supported vs not supported
  if (
    /(limitation|limit|kya nahi|cannot|can't|support|features|kya kya hai|capabilities|kya kar sakte|youtube.*(download|mp3|extract)|mp3.*youtube)/.test(low)
  ) {
    const limits = getActualLimitationsSummary(params.capabilities);
    const intro = hinglish
      ? `ReelSuno mein ${snap.templateCount} templates, ${snap.emotionCount} moods, ${snap.animationCount} text animations, ${snap.particleCount} particle effects, ${snap.fontCount} Devanagari fonts, ${snap.musicTrackCount} built-in tracks, Voice sync, Timeline aur 720p/1080p MP4 export hai. YouTube songs ko seedhe download/rip karke reel mein nahi lagaya jata — uske liye YouTube Audio Library ya khud ki licensed MP3/WAV file upload karein.\n\nCurrent limitations:`
      : `ReelSuno includes ${snap.templateCount} templates, ${snap.emotionCount} moods, ${snap.animationCount} text animations, ${snap.particleCount} particle types, ${snap.fontCount} Devanagari fonts, ${snap.musicTrackCount} built-in music tracks, Voice sync, Timeline editing, and 720p/1080p MP4 export. YouTube audio cannot be directly downloaded or ripped into MP4 exports; use the YouTube Audio Library or upload your own licensed MP3/WAV.\n\nCurrent limitations:`;
    return {
      matched: true,
      replyText: `${intro}\n• ${limits.join('\n• ')}`,
    };
  }

  // 3. How ReelSuno works overall
  if (
    /(how (does )?(reelsuno|this website|app) work|kaise kaam karta|how to use|use kaise|kaise banay|tutorial|guide)/.test(low)
  ) {
    return {
      matched: true,
      replyText: hinglish
        ? `ReelSuno mein reel banana 4 aasaan steps mein hota hai:\n1. Shayari Reel Maker: Apni shayari likhein, mood ("AI Auto" ya koi emotion) aur 30 mein se ek template chunein.\n2. Music & Voice: "Music & Audio" mein built-in track ya apna MP3 lagayein, aur "Voice Upload" mein apni awaaz jodein.\n3. Kinetic AI Director / Effects: Zaroorat ho toh word animation, light sweep, golden glow ya particles badlein (ya yahin mujhe bol dein).\n4. Timeline & Download: Top bar mein "Save" aur "Download" dabakar 720p ya 1080p 9:16 MP4 export karein.`
        : `Creating a reel in ReelSuno takes 4 steps:\n1. Shayari Reel Maker: Write or paste your Shayari, pick a mood (or AI Auto) and one of the ${snap.templateCount} templates.\n2. Music & Voice: Choose a built-in royalty-free track or upload MP3/WAV in Music & Audio, and optionally upload voiceover in Voice Upload.\n3. Kinetic AI Director & Effects: Customize word motions, particles, or cinema light layers (or ask me directly here).\n4. Timeline & Download: Fine-tune timing via Timeline if needed, click Save, and export 720p or 1080p 9:16 MP4 via Download.`,
    };
  }

  // 4. Specific feature location / how-to queries
  const asksLocationOrHow =
    /(kahan|where|kaise|how|milega|located|find|tab|page|button|setting|khol|open|export|download|timeline|save|login|sign in|font|particles|effects|voice|upload)/.test(
      low
    );

  // Only route to section docs if NOT an imperative edit command (e.g. "apply", "karo", "lagao", "badhao", "kam karo")
  const looksLikeEditCommand =
    /(apply|lagao|laga|karo|kardo|kar do|badhao|badha|kam karo|hatao|remove|band|add |enable|disable|set )/.test(
      low
    );

  if (asksLocationOrHow && !looksLikeEditCommand) {
    if (/(template|templates)/.test(low)) {
      const sampleNames = REEL_TEMPLATES.slice(0, 8)
        .map((t) => t.name)
        .join(', ');
      return {
        matched: true,
        replyText: hinglish
          ? `ReelSuno mein ${snap.templateCount} built-in templates hain (jaise ${sampleNames}, wagairah). Aap inhe "Shayari Reel Maker" ke template selector ya sidebar ke "Templates & Effects" page par dekh sakte hain — ya yahin "Royal Rajasthan template apply karo" bolkar turant laga sakte hain.`
          : `ReelSuno has ${snap.templateCount} built-in templates (including ${sampleNames}, and more). You can pick them in Shayari Reel Maker or Templates & Effects, or ask me directly to apply one.`,
      };
    }

    if (/(animation|animations|kinetic)/.test(low)) {
      const animList = TEXT_ANIMATION_OPTIONS.slice(0, 8)
        .map((a) => a.label)
        .join(', ');
      return {
        matched: true,
        replyText: hinglish
          ? `Text animations (${snap.animationCount} styles jaise ${animList}) "Shayari Reel Maker" aur line/word level tuning "Kinetic AI Director" page par milte hain. Aap mujhe seedhe bhi bol sakte hain, jaise "Is line par fade animation lagao".`
          : `There are ${snap.animationCount} text animations (including ${animList}) in Shayari Reel Maker, plus word-by-word acting controls inside Kinetic AI Director.`,
      };
    }

    if (/(font|fonts|devanagari|hindi font)/.test(low)) {
      const fonts = HINDI_FONT_OPTIONS.map((f) => f.label).join(', ');
      return {
        matched: true,
        replyText: hinglish
          ? `ReelSuno mein ${snap.fontCount} Devanagari fonts available hain: ${fonts}. Inhe "Shayari Reel Maker" ke style controls ya "My Preferences" mein set kar sakte hain.`
          : `Available Devanagari fonts (${snap.fontCount}): ${fonts}. Change them in Shayari Reel Maker or save a default in My Preferences.`,
      };
    }

    for (const sec of WEBSITE_SECTIONS) {
      if (sec.aliases.some((alias) => low.includes(alias))) {
        return {
          matched: true,
          replyText: hinglish
            ? `${sec.label} (${sec.hindi}): ${sec.purpose}\n\nMukhya options: ${sec.keyControls.slice(0, 3).join(' · ')}.`
            : `${sec.label}: ${sec.purpose}\n\nKey controls: ${sec.keyControls.slice(0, 3).join(' · ')}.`,
        };
      }
    }
  }

  return { matched: false, replyText: '' };
}
