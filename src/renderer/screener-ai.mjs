import {t as l10n} from "./i18n.mjs";
// Ready-made requests shown in the AI screening chat (screener-chat.mjs).
// The AI (main window, its own run) writes a formula, checks it and calls run_screener, which fills this screener and scans.
// Only price / volume / indicator conditions can be computed here, so the presets stay within those.
export const SCREEN_PRESETS=[
 [l10n("ui.15a7742a7a6a"),[l10n("ui.495b208164b9"),l10n("ui.fea29d2b6cb8"),l10n("ui.ef9845c1290c"),l10n("ui.e7f3a632cb6a")]],
 [l10n("ui.b87d56a70a2b"),[l10n("ui.fa2f9d50169e"),l10n("ui.10a5aecd54c8"),l10n("ui.0782c2588974")]],
 [l10n("ui.bb90bb9c9ccd"),[l10n("ui.d777290333c4"),l10n("ui.db3ee9d9c3ba"),l10n("ui.e466ad06e2fe")]],
 [l10n("ui.e88570470e7b"),[l10n("ui.6064adfaf06e"),l10n("ui.2870749faba4"),l10n("ui.47fb7bc4acfa")]],
 [l10n("menus.e539614ab6e4"),[l10n("ui.9135a10bde02"),l10n("ui.bc7095b5dc66"),l10n("ui.6bce16fe027d")]],
 [l10n("ui.33f3118cf05c"),[l10n("ui.a203a062eb8f"),l10n("ui.44176bf80bf0"),l10n("ui.5ef9018d5346")]],
 [l10n("ui.c2a96f93815e"),[l10n("ui.e147690b6bd2"),l10n("ui.d2e9b071dca4"),l10n("ui.b96878bd35a9")]],
];
