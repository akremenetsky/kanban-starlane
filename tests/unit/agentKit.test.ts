import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const render = (provider: string) =>
  execFileSync(process.execPath, ['agent-kit/compose.mjs', provider], {
    encoding: 'utf8',
    stdio: 'pipe',
  });

describe('secretary installation prompt', () => {
  it.each(['hermes', 'openclaw', 'opencode', 'generic'])(
    'includes a complete portable %s skill',
    (provider) => {
      const prompt = render(provider);
      expect(prompt).toContain('name: starlane-secretary');
      expect(prompt).toContain('Starlane secretary 1.1.0');
      expect(prompt).toContain('## ' + provider);
      for (const section of [
        'First conversation',
        'Scope and permissions',
        'Morning',
        'Weekly focus',
        'Weekly review',
        'Period close',
        'Scheduling',
      ]) {
        expect(prompt).toContain('## ' + section);
      }
      const setup = prompt.split('--- BEGIN SKILL.md ---')[0];
      expect(setup).toContain('Reuse an identical installation');
      expect(setup).toContain('interactive session');
      expect(setup).toContain('Start planning now or later?');
      expect(setup).toContain('verified launch command');
      expect(setup).toContain('Installation and planning are separate statuses');
      expect(setup).toContain('Never overwrite local changes');
      expect(setup).not.toContain('Begin with First conversation now');
      expect(prompt).toContain('one weekly outcome');
      expect(prompt).toContain('including paused jobs');
      expect(prompt).toContain('manual mode');
      expect(prompt).toContain('one question at a time');
      expect(prompt).toContain('4/8');
      expect(prompt).toContain('test delivery');
      expect(prompt).toContain('Never edit board Markdown');
      expect(prompt).toContain('no authority');
      expect(prompt).not.toMatch(/\{\{|\$\{|\[object Object\]/);
    }
  );
  it('keeps platform capabilities scoped to the selected provider', () => {
    expect(render('hermes')).toContain('cronjob_manage');
    expect(render('openclaw')).toContain('Gateway');
    const opencode = render('opencode');
    expect(opencode).toContain('.opencode/skills/starlane-secretary/SKILL.md');
    expect(opencode).toContain('primary agent');
    expect(opencode).toContain('OpenCode 2.x');
    expect(opencode).toContain('agents.<id>.permissions');
    expect(opencode).toContain('@starlane-secretary');
    expect(opencode).toContain('Do not promise an automatic greeting');
    expect(opencode).toContain('private delivery');
    expect(opencode).not.toMatch(/cronjob_manage|Gateway/);
    expect(render('generic')).not.toMatch(/cronjob_manage|Gateway|OpenCode/i);
  });
  it('rejects unknown providers instead of interpolating paths', () => {
    expect(() => render('../README')).toThrow(/unknown provider/i);
  });
});
