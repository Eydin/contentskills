#!/usr/bin/env node
// Stage 1b: narrate a storyboard. The narration goes in voice/, with its word timings in voice/voice.json.
// Which voice: the storyboard's "voice": {"provider": …}; without one, a project that has a recording uses it, and
// any other gets the user's usual voice (settings voice.provider). See voiceProvider in pipeline/timeline.js.
//   recorded     the user's own recording (pipeline/voice-recorded.mjs)
//   kokoro       the free local voice (pipeline/voice.py)
//   node pipeline/voice.mjs <project>
//   node pipeline/voice.mjs <project> --from <recording> [--shot <id>,<id>] [--accept <id>,<id>] [--list]
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {root, readStoryboard, readVoice} from './check.mjs';
import {settings} from './settings.mjs';
import {voiceProvider} from './timeline.js';
import {voicePython, voiceModels} from './tools.mjs';
import {checkRecorded, cutTake} from './voice-recorded.mjs';

try {
  const argv = process.argv.slice(2), valued = ['--from', '--shot', '--accept'], option = name => argv.includes(name) ? argv[argv.indexOf(name) + 1] : null;
  const project = argv.find((a, i) => !a.startsWith('--') && !valued.includes(argv[i - 1])), ids = name => option(name)?.split(',').map(s => s.trim()).filter(Boolean);
  if (valued.some(v => argv.includes(v) && !option(v))) throw Error('Usage: npm run voice <project> [-- --from <recording> [--shot <id>,<id>] [--accept <id>,<id>] [--list]]');
  const storyboard = readStoryboard(project);
  // these only mean something with a recording: without this, a slip would narrate with the storyboard's voice
  if (!option('--from') && ['--shot', '--accept', '--list'].some(flag => argv.includes(flag))) throw Error('--shot, --accept and --list go with --from <recording>.');
  if (option('--from')) { if (!cutTake(project, option('--from'), {only: ids('--shot') ?? null, accept: ids('--accept') ?? [], list: argv.includes('--list')}).ok) process.exitCode = 1; process.exit(); }
  const provider = voiceProvider(storyboard, readVoice(project), settings());
  if (provider === 'recorded') checkRecorded(project);
  else if (provider === 'kokoro') process.exitCode = spawnSync(voicePython(), [join(root, 'pipeline/voice.py'), join(root, 'projects', project), voiceModels()], {stdio: 'inherit'}).status ?? 1;
  else throw Error(`Unknown voice "${provider}" (the storyboard's "voice": {"provider": …}, or voice.provider in settings).`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
