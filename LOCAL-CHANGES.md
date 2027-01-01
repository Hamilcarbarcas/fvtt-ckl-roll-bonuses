# Local Changes

Record of every change on the `local-mods` branch that is not in upstream
(`dmrickey/fvtt-ckl-roll-bonuses`). Each entry says what changed, why, and whether it is ready
to offer upstream as a pull request. Add an entry for every new local change.

- **Branch:** `v14` (Foundry 14, PF1 v12; see entry 19). `local-mods` is the Foundry 13 line
- **Merged up to:** upstream 2.24.0 (`14ec581`). `local-mods` is at 2.23.5 (`faa823c`)
- **module.json version:** `99.0.0` (local marker so Foundry never offers an "update")
- **Build step:** none. Foundry loads `src/main.mjs` directly, and the live module folder is a
  symlink to this checkout, so edits are live.

Status key: **PR candidate** (general fix, upstreamable), **Needs review** (may be upstreamable
after cleanup), **Local only** (house rule or repo housekeeping, never upstream).

---

## 1. Dice Transform reflected in the Combat-tab damage tooltip

- **Status:** PR candidate
- **Commit:** uncommitted (2026-10-12)
- **Files:** `src/main.mjs`, `src/targeted/bonuses/dice-transform-bonus.mjs`

**Problem.** With a Dice Transform active, the damage cell on the actor's Combat tab shows the
transformed formula, but the hover tooltip's "Details" rows still show the original dice. The
cell comes from roll-bonuses' `actionDamage` override (`src/patch/action-damage.mjs`), which
already applies the transform. The tooltip comes from the system's
`ActorSheetPF._getTooltipContext` (`case "damage"`), which simplifies each `damage.parts` formula
directly and never calls `actionDamage`.

**Change.**
- `main.mjs`: the existing `_getTooltipContext` wrapper now passes `context` as a third argument
  to the `ckl-roll-bonuses_getDamageTooltipSources` hook. Existing handlers take
  `(item, sources)` and ignore the extra argument, so this is backward compatible.
- `dice-transform-bonus.mjs`: new `transformTooltip(item, sources, context)` handler on that hook.
  It runs the first "Details" row (the system pushes `damage.parts` first, so this is
  `damage.parts[0]`) through `preDamageRoll`, the same code the roll uses, and re-simplifies the
  result so `(3 + 1)d8 + 4` displays as `4d8 + 4`.

**Reviewer notes.** The row lookup depends on the system pushing `damage.parts` rows as the first
source list. That holds in PF1 v11.9 through v11.11. A sturdier upstream version could match the
row by `name === action.damage.parts[0].formula` instead.

---

## 2. Agile shown in the Combat-tab damage cell and tooltip

- **Status:** PR candidate
- **Commit:** `3214d27`, plus an uncommitted follow-up in `agile.mjs`
- **Files:** `src/patch/action-damage.mjs`, `src/targeted/bonuses/agile.mjs`

**Problem.** Agile swaps Strength for Dexterity at roll time, but the Combat-tab damage cell kept
showing the Strength modifier.

**Change.** `actionDamage` asks `AgileBonus.getDamageMod(action)` and, when Agile applies, adds
the unmultiplied Dex mod in place of Str (or adds Dex when the action has no Str to swap). The
uncommitted follow-up makes the tooltip rows match roll-time behavior: rows appear only when
Dex is higher than Str, they are built with `createChangeForTooltip`, and a missing source
entry no longer throws (`?? {}`).

---

## 3. Weapon Finesse tooltip when Str beats Dex

- **Status:** PR candidate
- **Commit:** `9c6c5b5`
- **Files:** `src/targeted/bonuses/finesse-bonus.mjs`

The Finesse tooltip now reflects the case where Strength is higher than Dexterity, so the
swap does not apply.

---

## 4. Finer action-type targets

- **Status:** PR candidate
- **Commit:** `138eed9`
- **Files:** `src/targeted/targets/action-type-target.mjs`, `src/util/action-type-helpers.mjs`,
  `lang/en.json`, `types/my-types.d.ts`, `types/roll-bonus-api.d.ts`

Adds Action Type target options: Melee Weapon (`mwak`), Ranged Weapon (`rwak`/`twak`),
Melee Spell (`msak`), Ranged Spell (`rsak`), and Spell Save (`spellsave`). The helpers are also
exposed on `api.utils.actionTypeHelpers`.

---

## 5. Conditional-modifier input lookup by id

- **Status:** PR candidate
- **Commit:** `cae9407`
- **Files:** `src/handlebars-handlers/targeted/bonuses/conditional-modifiers-input.mjs`

``document.querySelector(`#${id}`)`` becomes `document.getElementById(id)`. A CSS id selector
throws or misses when the generated id starts with a digit or contains characters that need
escaping. `getElementById` takes the raw id.

---

## 6. Script Call bonus: macro handling

- **Status:** Needs review
- **Commits:** `a9d0191`, `d226e42`
- **Files:** `src/targeted/bonuses/script-call-bonus.mjs`

- `a9d0191`: `executeScriptCalls` supports additional shared contexts and de-duplicates scripts.
- `d226e42`: a macro referenced by UUID is copied into a fresh, unsaved `Macro` (type, command,
  and name) before it runs, rather than running the world/compendium document itself.

Confirm the rationale for each before offering upstream.

---

## 7. Flanking detection per Astora rules

- **Status:** Local only (house rule)
- **Commit:** `8b8189b`
- **Files:** `src/util/positional-helper.mjs`

---

## 8. `packs/` untracked

- **Status:** Local only (repo housekeeping)
- **Commits:** `f300336`, `47cfa80`

`packs/` is gitignored on this branch. Older branches still track pack files, so switching to
them clobbers `packs/*/CURRENT`. Copy `packs/` aside (or use `git worktree`) before any checkout.

---

## 9. Standard subskills in skill pickers without an actor

- **Status:** Local only (depends on astora-mod's Subskills catalog)
- **Commit:** uncommitted (2026-10-26)
- **Files:** `src/util/get-skills.mjs`

**Problem.** On an item with no actor (compendium or world item), `getSkillChoices` offers base
skills and "All Crafts / Performs / Professions" only, so a bonus can't target Craft (Alchemy).
Subskill ids were positional per actor (`crf1`), so there was nothing stable to offer.

**Change.** astora-mod's Subskills feature gives subskills named keys from a catalog
(`crf.alchemy`, `prf.stringInstruments`). With no actor, `getSkillChoices` appends the Craft,
Perform, and Profession catalog entries, and `getSkillHints` labels them ("Craft (Alchemy)").
Read through `game.astoraMod?.subskills`, so it is a no-op without astora-mod.

**Reviewer notes.** Entries are added only without an actor: `_inspiration-join.mjs` treats an
actor's choices as skills that actor has, and a catalog id it lacks would throw in
`getSkillInfo`. On an actor, astora-mod creates an untrained-usable subskill the bonus aims at
(astora-mod `subskills/DESIGN.md` § 9).

---

## 10. Agile and Finesse skip prep on items without an actor

- **Status:** PR candidate
- **Commit:** uncommitted (2026-10-29)
- **Files:** `src/targeted/bonuses/agile.mjs`, `src/targeted/bonuses/finesse-bonus.mjs`

**Problem.** `prepareSourceData` reads `rollData.abilities.dex.mod`. An item with no actor (a
sidebar or compendium feat) has no `abilities` in its roll data, so configuring Agile on one
throws `Cannot read properties of undefined (reading 'dex')` on every prepare. The local hook
handler catches it, so it is console noise, not a broken save. Finesse has the same code.

**Change.** Both return early when `rollData.abilities` is missing. The readers
(`getDamageSourcesForTooltip`) already default to `{}`.

---

## 11. Threat check tolerates actors without traits

- **Status:** PR candidate
- **Commit:** uncommitted (2026-11-06)
- **Files:** `src/util/positional-helper.mjs`

**Problem.** `PositionalHelper.#threatens` reads `actor.system.traits.senses` for any `ActorPF`.
Some actor types have no `traits` (haunts, traps, container actors such as Item Piles'), so the
flanking check (`FlankHelper`, run from `preEnableFlankingCheck` on `pf1CreateActionUse`) throws
`Cannot read properties of undefined (reading 'senses')` whenever one stands near a target, and
the use logs an error.

**Change.** `actor.system.traits?.senses ?? {}`: such an actor has no blindsight, tremorsense or
see invisibility, so the blind and invisible tests read as they would for a creature without
those senses.

---

## 12. Default-on dialog checkboxes stay unticked

- **Status:** PR candidate
- **Commit:** uncommitted (2026-11-06)
- **Files:** `src/util/attack-dialog-helper.mjs`

**Problem.** `addCheckToAttackDialog` runs on every render of the attack dialog, and PF1's
dialog re-renders on every change. For a checkbox whose default is on (a conditional modifier
with `default: true`), it called `DialogValueTracker.track` each time, and unticking deleted the
tracked key. So an unticked default came back ticked at the next toggle of anything in the
dialog.

**Change.** The default is applied only when the dialog has no value for that key yet
(`DialogValueTracker.has`), and unticking stores `false` instead of deleting the key. Found
while designing astora-mod's two-weapon routines (its `two-weapon/DESIGN.md` §9), which tick
or untick these boxes from code.

---

## 13. Item-hint tags drop the label's source suffix

- **Status:** Local only
- **Commit:** uncommitted (2026-11-15)
- **Files:** `src/target-and-bonus-join.mjs`

**Problem.** Bonuses and targets registered by other modules carry a source tag in their label
(`Defense Bypass (magic equipment)`, `Charges (astora)`) so they can be told apart in the
picker. The item-hint tags on the actor sheet repeat the full label, which makes each tag long.

**Change.** A `hintLabel` helper strips one trailing parenthetical from the bonus or target
label before it goes into a hint (the bonus tag itself, the Targets tooltip, and the bonus lines
in the targeted-item tooltip). The picker still shows the full label. Item names, such as
`Finesse Training Agile Bonus (lvl 3)`, are untouched. Local only because upstream has no
parenthesized labels.

---

## 14. Tag Name for a bonus source

- **Status:** Needs review
- **Commit:** uncommitted (2026-11-15)
- **Files:** `src/consts.mjs`, `src/handlebars-handlers/add-bonus-to-item-sheet.mjs`, `styles/item-sheet.css`,
  `src/target-and-bonus-join.mjs`, `lang/en.json`

**Problem.** An item that boosts other items shows up on each of them as a tag named after the
source item, such as `Finesse Training Agile Bonus (lvl 3)` on every weapon. Long item names make
those rows wrap.

**Change.** A source item with bonuses gets a **Tag Name** text field at the bottom of its Roll
Bonuses section (Advanced tab), stored as `flags.ckl-roll-bonuses.tag-name`. When set, the tags
on targeted items use it in place of the item name; blank falls back to the name. The input has
no `name` attribute and saves itself on change, so the V1 sheet's submit-on-close never stamps
an empty flag onto items. Two sources given the same Tag Name share one tag, with both tooltips
merged.

A **Hide** checkbox beside the field (`flags.ckl-roll-bonuses.hide-tag`) drops this item's tag
from the items it targets entirely; the bonuses still apply, and the item's own tags on its own
row are unaffected. While checked, the Tag Name field is disabled. Also saves itself, with no
`name` attribute.

On a **self-targeted** item (Target: This Item), whose own row is where its bonuses land, both
controls also act on that row's source tags: Hide drops the Targets tag and every bonus tag,
and a Tag Name merges them into one tag under that name, its tooltip listing each bonus with
its hints and then the targets. Without a Tag Name the row keeps separate tags. Warnings
(missing targets or bonuses) always show.

## 15. Action range cache computed on first read

- **Status:** PR candidate
- **Commit:** uncommitted (2026-11-16)
- **Files:** `src/main.mjs`

**Problem.** `prepareItemData` computed `action.getRollData()` plus three `getRange()` calls for every
action of every item on every data prep, to fill `action[MODULE_NAME].range`. Its only reader is
`PositionalHelper`'s melee threat check (`src/util/positional-helper.mjs:219`), which runs only when
flanking, shooting into melee or a range condition is evaluated. On a Fire HD 10 tablet that loop was
about 390 ms of a 1.5 s rebuild for a 139-item character (about 26%), paid by every client on every
update to the actor (party-tablets DESIGN § 17.3).

**Change.** `range` is now a getter defined per data prep that computes `{ min, max, single }` the
first time it is read and keeps it until the next prep (each prep replaces `action[MODULE_NAME]`). A
read while it is being computed (the getRollData hook can be reached from inside `getRange`) gets
`{}`, which `PositionalHelper` already treats as "first data prep" and counts as threatening, the same
answer the old code gave before its first prep. A setter is kept so anything assigning `range` still
works.

**Reviewer notes.** Values can differ from before only in timing: they are computed from roll data at
first read (after prep has finished) rather than mid-prep.

**Measured 2026-11-16** on a Fire HD 10: a 139-item character's rebuild went from 1,474 ms to 1,022 ms
(median of 8). The flanking, shooting-into-melee and range-condition results it feeds are not yet
checked in play.

## 16. Positional checks without a canvas (party-tablets)

- **Status:** local only (depends on party-tablets; not a PR candidate as is)
- **Commit:** uncommitted (2026-11-16)
- **Files:** `src/util/no-canvas.mjs` (new), `src/util/positional-helper.mjs`, `src/util/flank-helper.mjs`,
  `src/targeted/targets/conditional/is-flanking-target.mjs`, `while-adjacent-to-target.mjs`,
  `while-sharing-square-with-target.mjs`

**Problem.** party-tablets runs player tablets with no canvas. There `TokenDocument#object` is null and
`game.scenes.viewed` is unset, so `PositionalHelper` and `FlankHelper` got null tokens (the flanking check
threw "reading 'scene'" on every attack from a tablet) and the adjacent / sharing-square / flanking
target conditions found no tokens.

**Change.** `no-canvas.mjs` has `tokenObject(doc)` (the placeable, or without a canvas party-tablets'
document-backed stand-in: `document`, `id`, `scene`, `actor`, `bounds`, everything the helpers read) and
`viewedScene()` (the viewed scene, or without a canvas the scene party-tablets follows). The six call
sites above use them in place of `.object` and `game.scenes.viewed`. With a canvas both return exactly
what the old code read.

**Measured 2026-11-16** on a Fire HD 10 tablet: distances from Kamaal's token to six tokens match the
canvas client's to the foot (10, 20, 20, 35, 55, 65 ft); six full checks (distance, adjacent, threatens)
took 19 ms. Flanking and the target conditions are not yet checked in play.

## 17. Specific-item targets reach only Create Attack children through the parent

- **Status:** PR candidate
- **Commit:** uncommitted (2026-12-09)
- **Files:** `src/targeted/targets/specific-item-target/specific-item-target.mjs`

**Problem.** The Item, Weapon and Spell targets match an item whose PF1 `links.parent` is targeted,
for any child. Upstream added the parent match in `f26a93c` (2023-08-24, "Make weapon targets include
attacks created from them") so a bonus on a weapon reaches the attack item PF1's weapon-sheet
**Create Attack** button makes and links as a child. The v10 rewrite (`9d6285e`, 2024-09-12) kept the
parent match but dropped the test that the child was such an attack, so every child matched. A double
weapon's off end, a weapon child of the main end (pf1-equipment-profiles DESIGN § 21), then received
every one-end spell aimed at the main end (Magic Weapon and the like; RAW these reach only one end).

**Change.** `_getSourcesFor` follows `links.parent` only when the item is an `attack` item, the
original intent. The When Active condition's parent check (`when-active-target.mjs`) is unchanged.
Patrick doesn't use Create Attack; the attack-item test keeps it working for others.

## 18. Script call to a missing macro is skipped, not thrown

- **Status:** PR candidate
- **Commit:** uncommitted (2026-12-15)
- **Files:** `src/targeted/bonuses/script-call-bonus.mjs`

**Problem.** The `getDelegate` OVERRIDE reads `fetched.type` straight after `fromUuid(this.value)`.
When a macro-type script call points at a macro that no longer exists, `fromUuid` returns null and the
override throws "Cannot read properties of null (reading 'type')". The thrown error cancels the whole
action use. The system's own `ItemScriptCall.getDelegate` returns the null and `execute` returns early
(`if (!scm) return;`), so without roll-bonuses a dangling call does nothing. Found 2026-12-15 on an
actor's copy of Combat Stamina whose script calls still name macros deleted from astora-mod's `macros`
pack in the embedded-macros cleanup.

**Change.** Return null when `fromUuid` finds nothing, matching the system.

## 19. Foundry 14 and PF1 v12 port

- **Status:** Local only. A stopgap: drop it if upstream releases its own v14 version
- **Commit:** uncommitted (2026-12-23)
- **Files:** most of `src/`, `module.json`. No Foundry 13 support on this branch
- **Tested:** syntax, imports, wrap targets, and parts in Node with stand-ins. Not run in Foundry yet

**Kept the same.** Flag names, the API on `game.modules.get('ckl-roll-bonuses').api`, and the
`ckl-roll-bonuses_*` hooks, so items need no conversion here and dependent modules keep working.

**Patches replaced by PF1 hooks.** Skill, save, initiative, caster level, concentration and BAB rolls
use `pf1.roll.*.configure` and `.changes`. Attack rolls use `pf1.action.attack.configure`. The d20 roll,
saving throw, initiative and embedded-document patches are gone.

**Patches kept, because PF1 has no hook for them.**

| Patch | Why |
|---|---|
| `pf1.utils.formula.actionDamage` | The damage shown on sheets is worked out here, with no hook |
| `ActionUse#handleConditionals` | Our conditional modifiers and dice transforms go in while PF1 sorts its own |
| `ItemPF#_executeScriptCalls`, `ScriptCall#getDelegate` | Script Call bonuses run in PF1's list, by priority |
| `Change#evaluate` | Fate's Favored and Change Type Modification alter a change's value |
| Core dice: `Roll#evaluateSync`, `_evaluateASTSync`, `DiceTerm#_evaluateSync` | `forceSync` rolls |
| The other wraps in `src/main.mjs` | They add to a result and call the original |

**Switched off.** These files stay but are not loaded (`src/bonuses/_init-specific-bonuses.mjs`):
Armor Focus and Improved Armor Focus, permanent skill bonuses (deprecated upstream), Skill Rank Override,
Take 10, Versatile Skill, Versatile Training. An item set up with one keeps its flags; the bonus does nothing.

**Migrations.** The old data migrations (v1 to v6, v23) expect PF1 v11 data and are not loaded. A world
must have been opened with 2.23 or later on Foundry 13 first.

**Old-style windows.** The bonus picker, the item, actor and token pickers, and the settings windows still use
Application V1, which Foundry 14 supports.

**Changes to earlier entries.** Entry 9: skill ids are PF1 v12's (`craft.alchemy`). Ids saved on v13
(`crf.alchemy`) are translated when read (`toSkillId` in `src/util/get-skills.mjs`).

**Fixed in review (2026-12-25), on this branch only.**

- Range penalty: PF1 v12 has its own, so ours replaces it instead of adding to it. A penalty or increment picked in the attack dialog wins (`ranged-increment-penalty-global-bonus.mjs`, new hook `actionUsePreApplyConfig`).
- Attack dialog boxes are remembered per use, not across uses (`attack-dialog-helper.mjs`).
- Charge multiplier finds PF1 v12's Charge box (`damage-multiplier-global-bonus.mjs`).
- Racial Weapon Focus reads tags as a Set (`racial-weapon-focus.mjs`); see also entry 20.
- Skill bonuses work on subskills, whose ids have a dot (`conditional-helpers.mjs`).
- Roll Untrained removes PF1's "Untrained" note (`roll-untrained.mjs`).
- The save DC label includes our bonus, and attack sources pass all their arguments on (`main.mjs`).

**Fixed in testing (2026-12-26), on this branch only.**

- Items with a Conditional Modifiers bonus showed no roll bonus inputs on the Advanced tab. PF1 v12 moved the template ours included, and the error stopped every input after it. The module has its own copy now (`conditionals-list.hbs`).
- **Ignore Melee Range** and **Skip Ranged Increment Checks** in the attack dialog work when ticked. Their names have dots, which PF1 v12's dialog nests on submit (`attack-dialog-helper.mjs`).
- The damage type partial is loaded by the module, because PF1 v12 only loads it for some of its windows (`templates.mjs`).

## 20. Bug fixes from the Foundry 14 review

- **Status:** PR candidates, each on its own
- **Commit:** uncommitted (2026-12-25)
- **Tested:** in Node with stand-ins for Foundry. Not run in Foundry yet
- Both lines carry this entry. Entry 19 is the port and exists on the v14 branch only

| Bonus or target | Problem | Change |
|---|---|---|
| Ranged Increment "Overall Penalty Reduction" (`ranged-increment-penalty-bonus.mjs`) | It made the penalty bigger | Subtracts |
| The two ranged increment tooltips (`lang/`) | Swapped | Put right |
| Caster Level bonus, elemental caster level (`caster-level-bonus.mjs`, `base-elemental-cl-dc.mjs`) | Lost when the check is rolled from the card's button | The action is looked up from the message (`src/util/get-action-from-roll-options.mjs`) |
| Elemental caster level by domain (`base-elemental-cl-dc.mjs`) | Read `item.learnedAt`, which doesn't exist | Reads `item.system.learnedAt` |
| Critical bonus hint (`crit-bonus.mjs`) | Showed the wrong value for the range | Reads the offset |
| Vital Strike hint (`vital-strike.mjs`) | Wrong text | Uses the tooltip text |
| Vital Strike damage (`vital-strike.mjs`, 2026-12-27) | Invalid formula when the weapon's dice already have a label (`1d8[Weapon Dice][Vital Strike]`) | Drops the dice's own label first |
| Fortune and Misfortune, ranged (`fortune-handler.mjs`) | Thrown attacks were left out | Added |
| Flanking check (`flanking-global-bonus.mjs`) | Error when the action has no token | Falls back to the actor's token, else skips |
| While Sharing Square With (`while-sharing-square-with-target.mjs`) | Always on when no ally is in the scene; needed every ally, though the tooltip says any | Any one ally |
| While Equipped (`while-equipped-target.mjs`) | Did nothing unless a token was targeted | No target needed |
| Relative Size (`relative-size-target.mjs`) | A difference below Fine matched nearly every size | Stops at Fine |
| Spell Specialization (`spell-specialization.mjs`) | With no spell chosen, every spell got +2 caster level. Exclusions saved through the API were ignored | Needs a chosen spell; reads the exclusions |
| Fate's Favored in the attack breakdown (`fates-favored.mjs`) | Looked for the feat on the weapon, so it was never listed. The total was right | Looks on the actor |
| Racial Weapon Focus (`_init-specific-bonuses.mjs`) | On the item sheet, but the file with its +1 and hints was never imported, so it did nothing | Imported |
| Weapon Specialization and Greater, new item (`weapon-specialization/`) | Console error when the actor has no Weapon Focus | No error |
| `getEnhancementBonusForAction` (`enhancement-bonus-helper.mjs`) | A single target was dropped; our callers pass lists | Kept |

## 21. Maneuver items and blank ranges no longer threaten at any distance

- **Status:** PR candidate
- **Commit:** uncommitted (2026-12-28)
- **Files:** `src/util/positional-helper.mjs`
- **Tested:** not run in Foundry yet
- On the v14 branch only

**Problem.** The threat check treats an action with no range as always in reach. Combat maneuver items
have none, so an ally with a Trip or Overrun item flanked from anywhere on the scene.

**Change.** When checking what a creature threatens with in general (no specific action given):
- combat maneuver actions are left out, since having one is not being armed;
- any other melee action with no range uses the creature's normal melee reach.

The check for the action being used is unchanged. pf1-combat-maneuvers now gives its items melee range
(2026-12-28), so "must threaten the target" covers them.

## 22. Condition target set through the API

- **Status:** PR candidate
- **Commit:** uncommitted (2026-12-29)
- **Files:** `src/targeted/targets/conditional/condition-target.mjs`
- **Tested:** in Foundry, by the Quench batch `quench-tests.mod.ckl-roll-bonuses`

`ConditionTarget.configure(item, "prone")` still stored one name, but the target now reads a list, so
every attack by the item's owner failed with an error. It stores a list, and takes one name or several.

## 23. Specific Item can target a charged item with no action

- **Status:** PR candidate
- **Commit:** uncommitted (2026-12-30)
- **Files:** `src/targeted/targets/specific-item-target/specific-item-target.mjs`
- **Tested:** in Foundry, on a monk with Zen Devotion

**Problem.** Specific Item only offered items with an action. A pool with none (Stamina Pool, Bomb,
Chi) couldn't be picked, so a bonus to its uses, such as Extra Stamina's, had nothing to change.

**Change.** Items with limited uses are offered too. Single-use items still need an action.

## 24. Critical multiplier bonus on PF1 v12.2

- **Status:** PR candidate (needs PF1 v12.2)
- **Commit:** uncommitted (2026-12-31)
- **Files:** `src/main.mjs`, `src/util/hooks.mjs`, `src/targeted/bonuses/crit-bonus.mjs`
- **Tested:** not in Foundry

**Problem.** The bonus was written into the roll data's `action.ability.critMult`. PF1 v12.2 works the
multiplier out in the new `Action#getCritMult()`, from the action itself, so the bonus did nothing.

**Change.** `getCritMult` is wrapped and the bonus added to the one PF1 passes in. PF1 still decides that a
broken weapon is x2 and that some actions can't crit.

## 25. No critical tag on the items a Critical bonus reaches

- **Status:** local preference; the first problem below is a bug worth reporting
- **Commit:** uncommitted (2026-12-31)
- **Files:** `src/targeted/bonuses/crit-bonus.mjs`
- **Tested:** not in Foundry

**Problem.** In PF1 v12 an action that can't threaten has a null crit range, which never equalled the
tag's fallback of 20, so every such item (most spells) was tagged 20/x2. Patrick finds the tag too
much on other items as well.

**Change.** The tag is removed. The note on the chat card, and the tag on the bonus's own source, stay.

## 26. Icon tags for a bonus source

- **Status:** Needs review (builds on § 14)
- **Commit:** uncommitted (2026-12-31)
- **Files:** `src/consts.mjs`, `src/handlebars-handlers/add-bonus-to-item-sheet.mjs`,
  `src/target-and-bonus-join.mjs`, `styles/actor-sheet.css`, `styles/item-sheet.css`, `lang/en.json`
- **Tested:** in Foundry by Patrick, 2026-12-31

**Problem.** A source that reaches many items, such as Arcane Reservoir on every spell, repeats its
name on every row.

**Change.** An **Icon** checkbox beside Tag Name shows the tag as an image, with the name as the
tooltip's first line. Stored as `flags.ckl-roll-bonuses.tag-icon`: `true` follows the item's own image,
a path is one picked by clicking the thumbnail. Sources that share a Tag Name share the first one's
icon. On a self-targeted item it merges the row's tags into one, as a Tag Name does. Item Hints'
"Iconize hints" setting turned off shows the name as text again.
