import type { App, TFile } from 'obsidian';
import { CARD_LINKS_PATH } from 'src/constants';

import type { CrossLinks } from '../../packages/core/src/crossBoardCards';
import { readCrossNote, writeCrossNote } from '../../packages/core/src/crossBoardNote';

/** A missing note is an empty graph. An existing unknown note is never writable. */
export class CardLinkStore {
  links: CrossLinks = { relations: [], memberships: [] };
  private file?: TFile;
  private source?: string;
  private ready = false;

  constructor(private app: App) {}

  async read() {
    const vault = this.app.vault;
    const file = vault.getFileByPath(CARD_LINKS_PATH) ?? undefined;
    const source = file ? await vault.read(file) : undefined;
    if (this.ready && file === this.file && source === this.source) return;
    this.ready = false;
    const links = source === undefined ? { relations: [], memberships: [] } : readCrossNote(source);
    if (!links || (!file && vault.getAbstractFileByPath(CARD_LINKS_PATH)))
      throw Error('Invalid card links note');
    this.links = links;
    this.file = file;
    this.source = source;
    this.ready = true;
  }

  async write(next: CrossLinks, valid: () => boolean = () => true) {
    const vault = this.app.vault;
    const check = () => {
      if (
        !this.ready ||
        !valid() ||
        (vault.getFileByPath(CARD_LINKS_PATH) ?? undefined) !== this.file
      )
        throw Error('Card links changed');
    };
    check();
    const markdown = writeCrossNote(next, this.source);
    if (this.file) {
      await vault.process(this.file, (current) => {
        check();
        if (current !== this.source) throw Error('Card links changed');
        return markdown;
      });
    } else {
      const folder = CARD_LINKS_PATH.slice(0, CARD_LINKS_PATH.lastIndexOf('/'));
      if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
      check();
      this.file = await vault.create(CARD_LINKS_PATH, markdown);
    }
    this.source = markdown;
    this.links = next;
  }
}
