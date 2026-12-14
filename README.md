# Ember Banner Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/slow-respon/tactics-game-20261213/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/slow-respon/tactics-game-20261213/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the [make.fun best turn-based tactics game bounty](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

Lead five heroes — banner knight, ashwood archer, cinder mage, lantern cleric
and ember rogue — across two hand-made battles against a cinder warband.
Terrain matters: ashwood and cinder hills protect, the banner keep heals,
blackwater and ruined walls block. Every strike is previewed with damage, hit
chance, crit and counterattack before you commit, and each class carries a
signature ability: shield slam stuns, volley splashes, kindle burns, mend
heals, and a backstab from beside an ally doubles damage. The foe AI weighs
damage, kills, counterattack risk and defensive ground on every tile it can
reach, hexes your strongest hero and hamstrings your fastest.

Play locally with `node serve.ts`, then open http://localhost:8080.
Click a hero, blue tiles move, the red wash is strike range after moving,
click a foe once to preview and again to strike. Tab cycles heroes, E ends
the turn, arrow keys and Enter work too, M mutes the synth sound.

Static files under `game/`, no build step, no network requests. MIT licensed.
