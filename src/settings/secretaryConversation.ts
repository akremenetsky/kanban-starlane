import { addLandscape } from 'src/components/StarlaneArt';
import { c } from 'src/components/helpers';
import { t } from 'src/lang/helpers';

export function showFirstConversation(
  el: HTMLElement,
  provider: string,
  agentLabel: string,
  copied: boolean
) {
  addLandscape(el);
  el.createEl('h3', { text: t('First conversation with your secretary') });
  el.createEl('strong', {
    text: agentLabel,
  });
  el.createEl('p', {
    text: copied
      ? t('Instructions copied. Paste them into a private chat before copying the first message.')
      : t('Paste the instructions from the previous step into a private chat first.'),
  });
  el.createEl('p', {
    text: t(
      'After setup, choose whether to start now or later. If the chat does not open, select the agent above and send this message.'
    ),
  });
  const input = el.createEl('textarea', {
    cls: c('secretary-starter'),
    attr: { 'aria-label': t('First message'), rows: '4' },
  });
  input.readOnly = true;
  const prefix =
    provider === 'hermes'
      ? '/starlane-secretary '
      : provider === 'opencode'
        ? '@starlane-secretary '
        : t('Use the starlane-secretary skill.') + ' ';
  input.value =
    prefix +
    t(
      'If I have a plan, offer to resume it. Otherwise help me choose a goal, review an existing project or plan today.'
    );
  return input;
}
