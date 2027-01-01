import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, openBoard, resetWorkspace } from '../helpers';

describe('optional planning assistant', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('opens planning from a board and offers the secretary before and after setup', async () => {
    const star = browser.$('.side-dock-ribbon-action[aria-label*="Open planning"]');
    await star.waitForDisplayed();
    const mark = 'svg path[fill="currentColor"]';
    expect(await star.$(mark).getAttribute('d')).toContain('M351 13Q354 37 376 40');
    expect(
      await browser.execute(
        (el) => el.previousElementSibling?.getAttribute('aria-label'),
        await star.getElement()
      )
    ).toContain('Create new board');
    await openBoard('Boards/Basic.md');
    const button = browser.$('.view-action[aria-label="Open planning"]');
    await button.waitForDisplayed();
    expect(await button.$(mark).isExisting()).toBe(true);
    await button.click();
    await browser.$(cls('landscape')).waitForDisplayed();
    for (const configured of [false, true]) {
      if (configured) {
        await browser.$(cls('planning-start')).click();
        await browser.$(cls('planning-tab-goals')).waitForDisplayed();
      }
      const secretary = browser.$(cls('planning-secretary'));
      await secretary.waitForDisplayed();
      await secretary.click();
      await browser.$(cls('secretary')).waitForDisplayed();
      await browser.keys('Escape');
      await browser.$(cls('secretary')).waitForExist({ reverse: true });
    }
    await browser.$(cls('planning-tab-review')).click();
    await browser.$(cls('horizon')).waitForDisplayed();
    await browser.executeObsidianCommand('kanban-starlane:pin-focus');
    await browser.$(cls('week-summary') + ' ' + cls('horizon')).waitForDisplayed();
  });

  it('replays and dismisses the tour without creating files', async () => {
    const paths = () =>
      browser.executeObsidian(({ app }) =>
        app.vault
          .getFiles()
          .map((f) => f.path)
          .sort()
      );
    const before = await paths();
    await browser.executeObsidianCommand('kanban-starlane:open-tour');
    const tour = browser.$(cls('tour'));
    await tour.waitForExist({ timeout: 2500 });
    for (let i = 1; i < 4; i++) {
      const next = tour.$('button.mod-cta');
      await next.waitForStable();
      await next.click();
      expect(await tour.getText()).toContain(String(i + 1) + ' / 4');
    }
    await browser.keys('Escape');
    await tour.waitForExist({ reverse: true });
    expect(await paths()).toEqual(before);
  });

  it('explains the selected profile and keeps read-only preferences across steps', async () => {
    await browser.executeObsidianCommand('kanban-starlane:open-secretary');
    const wizard = browser.$(cls('secretary'));
    await wizard.waitForDisplayed();
    await wizard.waitForStable();
    const row = () => wizard.$('.setting-item:has(option[value="advisor"])');
    const profile = () => row().$('select');
    const hint = () => row().$('.setting-item-description').getText();
    const toggle = () => wizard.$(cls('secretary-readonly') + ' .checkbox-container').click();
    const next = () => wizard.$('button.mod-cta').click();
    const choose = (value: string) => profile().selectByAttribute('value', value);

    const assistant = await hint();
    await choose('advisor');
    expect(await hint()).not.toBe(assistant);
    expect(await hint()).toContain('asks before editing');
    await choose('assistant');
    expect(await hint()).toBe(assistant);
    expect(assistant).toContain('edits tasks on request');
    await choose('autonomous');
    expect(await hint()).toContain('on its own');
    await toggle();
    expect(await hint()).toContain('Read-only');
    await choose('advisor');
    expect(await hint()).toContain('Read-only');
    await toggle();
    expect(await hint()).toContain('asks before editing');
    await toggle();
    await next();
    await wizard.$('button=Previous step').click();
    expect(await profile().getValue()).toBe('advisor');
    expect(await hint()).toContain('Read-only');
    await next();
    await next();
    const summary = await wizard.$(cls('secretary-summary')).getText();
    expect(summary).toContain('Current agent');
    expect(summary).toContain('Read-only');
    expect(summary).toContain('Manual summary only');
    expect(summary).toContain('09:00');
    expect(summary).not.toContain('Period review');
    expect(await wizard.$('textarea').isDisplayed()).toBe(false);
    await wizard.$('summary').click();
    await wizard.$('textarea').waitForDisplayed();
    const prompt = await wizard.$('textarea').getValue();
    expect(prompt).not.toContain('targetAgent');
    expect(prompt).not.toContain('starlane-bot');
    expect(prompt).toContain('"profile": "Advisor"');
    expect(prompt).toContain('"readOnly": true');
    await browser.keys('Escape');
  });

  it('targets a separate Hermes agent only by opt-in and reviews the actual choices', async () => {
    await browser.executeObsidianCommand('kanban-starlane:open-secretary');
    const wizard = browser.$(cls('secretary'));
    await wizard.waitForDisplayed();
    await wizard.waitForStable();
    const separate = () => wizard.$(cls('secretary-separate'));
    const name = () => wizard.$(cls('secretary-agent-name') + ' input');
    const next = () => wizard.$('button.mod-cta').click();
    const previous = () => wizard.$('button=Previous step').click();
    const provider = () => wizard.$('select');
    expect(await separate().isDisplayed()).toBe(true);
    expect(await name().isExisting()).toBe(false);
    await separate().$('.checkbox-container').click();
    expect(await name().getValue()).toBe('starlane-bot');
    await name().setValue('../default');
    await next();
    expect(await name().isDisplayed()).toBe(true);
    await name().setValue('coach-plans');
    await wizard.$(cls('secretary-scope') + ' input').setValue('Prototype');
    await next();
    for (const toggle of await wizard.$$('.checkbox-container.is-enabled').getElements())
      await toggle.click();
    await next();
    const review = () => wizard.$(cls('secretary-summary')).getText();
    expect(await review()).toContain('coach-plans');
    expect(await review()).toContain('Prototype');
    expect(await review()).toContain('No reminders');
    expect(await wizard.getText()).not.toContain('check the next run');
    const prompt = await wizard.$('textarea').getValue();
    expect(prompt).toContain('"targetAgent": "coach-plans"');
    expect(prompt).toContain('"routines": []');
    expect(prompt).toContain('If the agent already exists');
    expect(prompt).toContain('Never install in the initiating agent');
    expect(prompt).toContain('one weekly outcome');
    expect(prompt.split('--- BEGIN SKILL.md ---')[1]).not.toContain('coach-plans');
    await wizard.$('button=Copy instructions').click();
    await wizard.$('button=Copy first message').waitForDisplayed({ timeout: 2500 });
    expect(await wizard.getText()).toContain('Hermes · coach-plans');
    const message = await wizard.$('textarea').getValue();
    expect(message).toContain('/starlane-secretary ');
    expect(message).not.toMatch(/Prototype|coach-plans|targetAgent/);
    await wizard.$('button=Copy first message').click();
    expect(await wizard.getText()).toContain('Copied');
    await previous();
    expect(await wizard.$('textarea').getValue()).toBe(prompt);
    await previous();
    await previous();
    expect(await name().getValue()).toBe('coach-plans');
    await next();
    await next();
    expect(await wizard.$('textarea').getValue()).toBe(prompt);
    await previous();
    await previous();
    await provider().selectByAttribute('value', 'openclaw');
    expect(await separate().isDisplayed()).toBe(true);
    expect(await name().isExisting()).toBe(false);
    await next();
    await next();
    expect(await review()).not.toContain('coach-plans');
    expect(await wizard.$('textarea').getValue()).not.toContain('targetAgent');
    await previous();
    await previous();
    await provider().selectByAttribute('value', 'hermes');
    expect(await name().getValue()).toBe('coach-plans');
    await browser.keys('Escape');
  });

  for (const provider of ['openclaw', 'opencode', 'generic']) {
    it('checks support before requesting a separate agent for ' + provider, async () => {
      await browser.executeObsidianCommand('kanban-starlane:open-secretary');
      const wizard = browser.$(cls('secretary'));
      await wizard.waitForDisplayed();
      await wizard.waitForStable();
      await wizard.$('select').selectByAttribute('value', provider);
      const choice = wizard.$(cls('secretary-separate'));
      expect(await choice.isDisplayed()).toBe(true);
      expect(await wizard.$(cls('secretary-agent-name')).isExisting()).toBe(false);
      await choice.$('.checkbox-container').click();
      await wizard.$(cls('secretary-agent-name') + ' input').setValue('weekly-coach');
      await wizard.$('button.mod-cta').click();
      await wizard.$('button.mod-cta').click();
      expect(await wizard.$(cls('secretary-summary')).getText()).toContain('weekly-coach');
      const text = await wizard.$('textarea').getValue();
      expect(text).toContain('"targetAgent": "weekly-coach"');
      expect(text).toContain('If unsupported');
      expect(text).toContain('Never install in the initiating agent');
      expect(text).not.toMatch(/hermes/i);
      expect(text).toContain('## ' + provider);
      if (provider === 'openclaw') expect(text).toContain('Do not change Gateway');
      else expect(text).not.toMatch(/openclaw|gateway/i);
      if (provider === 'opencode') {
        expect(await wizard.$(cls('secretary-summary')).getText()).toContain(
          'OpenCode · weekly-coach'
        );
        expect(text).toContain('.opencode/skills/starlane-secretary/SKILL.md');
      }
      await wizard.$('button.mod-cta').click();
      expect(await wizard.getText()).toContain('First conversation with your secretary');
      expect(await wizard.getText()).toContain('weekly-coach');
      const starter = await wizard.$('textarea').getValue();
      expect(starter.startsWith('@starlane-secretary ')).toBe(provider === 'opencode');
      expect(starter).toContain('existing project');
      await wizard.$('button=Close').click();
      await wizard.waitForExist({ reverse: true });
    });
  }

  it('builds an offline prompt for a scoped provider without activating jobs', async () => {
    await browser.executeObsidianCommand('kanban-starlane:open-secretary');
    const wizard = browser.$(cls('secretary'));
    await wizard.waitForExist();
    const provider = wizard.$('select');
    await provider.waitForStable();
    await provider.selectByAttribute('value', 'openclaw');
    await wizard.$('button.mod-cta').click();
    await wizard.$('button.mod-cta').click();
    const text = await wizard.$('textarea').getValue();
    expect(text).toContain('## openclaw');
    expect(text).not.toContain('## hermes');
    expect(text).toContain('Assistant');
    expect(text).toContain('First conversation');
    await wizard.$('button.mod-cta').click();
    expect(await wizard.getText()).toContain('OpenClaw · Current agent');
    await browser.keys('Escape');
  });
});
