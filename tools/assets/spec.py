# 어떤 원본에서 무엇을 굽는지 적은 목록. python3 -I spec.py <assets-src> <slots.json> > spec.json
import json, sys, os
R = sys.argv[1]; slots = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and os.path.exists(sys.argv[2]) else {}
A = R + '/adventurers/Characters/gltf/'; K = R + '/skeletons/Characters/gltf/'; KA = R + '/skeletons/Assets/gltf/'; AA = R + '/adventurers/Assets/gltf/'
S = {}
IDLE = 'Idle'

def human(name, body, parts, attack, cast, idle=IDLE, head=None, attach=(), extra=None):
    b = body.split('_')[0]
    base = [f'{b}_{p}' for p in ('ArmLeft', 'ArmRight', 'Body', 'LegLeft', 'LegRight')] + [head or f'{b}_Head']
    S[name] = dict(src=A + body + '.glb', parts=base + list(parts), height=2.4, attach=list(attach),
                   clips=dict(idle=idle, attack=attack, cast=cast, cheer='Cheer', walk='Walking_A', **(extra or {})))

def bone(name, body, skip, attack, cast, attach, idle=IDLE):
    S[name] = dict(src=K + body + '.glb', skip=['Icosphere'] + skip, height=2.4, attach=attach,
                   clips=dict(idle=idle, attack=attack, cast=cast, cheer='Cheer', walk='Walking_D_Skeletons'))

def skw(f, like, b='handslot.r'): return dict(src=KA + f + '.gltf', bone=b, matrix=slots.get(like, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]))

crown = dict(crown=[0.36, 0.30], bone='head', z=2.33)
# 왕궁 해고자
human('gatekeeper', 'Knight', ['Rectangle_Shield', '1H_Sword', 'Knight_Helmet', 'Knight_Cape'], 'Block_Attack', 'Block')
human('swordmaster', 'Knight', ['2H_Sword', 'Knight_Cape'], '2H_Melee_Attack_Slice', '2H_Melee_Attack_Spin', idle='2H_Melee_Idle')
human('arbalist', 'Rogue', ['2H_Crossbow', 'Rogue_Cape'], '2H_Ranged_Shoot', '2H_Ranged_Shooting', idle='2H_Ranged_Aiming')
human('chef', 'Barbarian', ['Mug'], 'Throw', 'Cheer')
# 산적
human('axeman', 'Barbarian', ['2H_Axe', 'Barbarian_Hat'], '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', idle='2H_Melee_Idle')
human('bandit_boss', 'Barbarian', ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat', 'Barbarian_Cape'], '1H_Melee_Attack_Chop', 'Cheer')
human('pickpocket', 'Rogue_Hooded', ['Knife', 'Knife_Offhand', 'Rogue_Cape'], 'Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Stab', head='Rogue_Head_Hooded')
human('bomber', 'Rogue_Hooded', ['Throwable'], 'Throw', 'Throw', head='Rogue_Head_Hooded')
# 해골 조합
bone('bone_guard', 'Skeleton_Warrior', [], '1H_Melee_Attack_Chop', 'Block', [skw('Skeleton_Shield_Large_A', 'Rectangle_Shield', 'handslot.l'), skw('Skeleton_Axe', '1H_Sword')])
bone('bone_blade', 'Skeleton_Rogue', [], 'Dualwield_Melee_Attack_Chop', '2H_Melee_Attack_Spinning', [skw('Skeleton_Blade', '1H_Sword'), skw('Skeleton_Blade', '1H_Sword_Offhand', 'handslot.l')])
bone('bone_mage', 'Skeleton_Mage', [], 'Spellcast_Shoot', 'Spellcast_Raise', [skw('Skeleton_Staff', '2H_Sword')], idle='2H_Melee_Idle')
bone('bone_archer', 'Skeleton_Minion', [], '2H_Ranged_Shoot', '2H_Ranged_Shooting', [skw('Skeleton_Crossbow', '2H_Sword')], idle='2H_Ranged_Aiming')
# 빚쟁이
human('debt_knight', 'Knight', ['1H_Sword', 'Spike_Shield', 'Knight_Helmet'], '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop')
human('gambler', 'Mage', ['Spellbook_open', 'Mage_Cape'], 'Spellcast_Shoot', 'Spellcast_Long')
human('pawnbroker', 'Rogue', ['1H_Crossbow'], '1H_Ranged_Shoot', '1H_Ranged_Shooting', idle='1H_Ranged_Aiming')
human('loanshark', 'Mage', ['Mage_Hat', 'Spellbook', 'Mage_Cape'], 'Use_Item', 'Spellcasting')
# 만년 유학생
human('pyro', 'Mage', ['Mage_Hat', '1H_Wand', 'Mage_Cape'], 'Spellcast_Shoot', 'Spellcast_Raise')
human('volt', 'Mage', ['Mage_Hat', '2H_Staff'], 'Spellcast_Shoot', 'Spellcast_Raise', idle='2H_Melee_Idle')
human('rune', 'Knight', ['1H_Sword', 'Knight_Cape'], '1H_Melee_Attack_Stab', '1H_Melee_Attack_Slice_Horizontal')
human('tutor', 'Mage', ['Spellbook_open'], 'Interact', 'Spellcast_Raise')
# 전설, 국왕, 점쟁이
human('hero', 'Knight', ['2H_Sword', 'Knight_Cape'], '2H_Melee_Attack_Slice', '2H_Melee_Attack_Spin', idle='2H_Melee_Idle')
bone('bone_king', 'Skeleton_Warrior', ['Skeleton_Warrior_Helmet'], '2H_Melee_Attack_Chop', 'Taunt', [skw('Skeleton_Axe', '1H_Axe'), dict(crown, z=2.12)], idle='2H_Melee_Idle')
human('king', 'Knight', ['Knight_Cape', '1H_Sword'], '1H_Melee_Attack_Chop', 'Cheer', attach=[crown], extra=dict(hit='Hit_A', sad='Sit_Floor_Idle', point='Interact'))
human('fortune', 'Mage', ['Mage_Hat', 'Spellbook_open', 'Mage_Cape'], 'Spellcasting', 'Spellcast_Raise', extra=dict(nod='Interact'))
S['king']['dumpslots'] = False
# 콩알 괴물
C = R + '/cute/FBX/'
walk = dict(idle='Idle', walk='Walk', attack='Bite_Front', death='Death', dance='Dance')
fly = dict(walk='Flying', attack='Bite_Front', death='Death')
for n, f, c in [('alien', 'Alien', walk), ('alien_tall', 'Alien_Tall', walk), ('bat', 'Bat', fly), ('cactus', 'Cactus', walk), ('crab', 'Crab', walk),
                ('cthulhu', 'Cthulhu', dict(walk='Flying', attack='HitRecieve')), ('cyclops', 'Cyclops', walk), ('demon', 'Demon', walk), ('ghost', 'Ghost', walk),
                ('greendemon', 'GreenDemon', walk), ('mushroom', 'Mushroom', dict(idle='Idle')), ('skull', 'Skull', walk), ('tree', 'Tree', walk),
                ('yeti', 'Yeti', walk), ('drake', 'YellowDragon', dict(walk='Flying', attack='Bite_Front', death='Death')),
                ('panda', 'Panda', walk), ('deer', 'Deer', walk), ('penguin', 'Penguin', dict(idle='Idle')), ('pig', 'Pig', dict(idle='Idle')), ('chicken', 'Chicken', dict(idle='Idle')),
                ('bee', 'Bee', dict(idle='Flying', attack='Bite_Front'))]:
    S[n] = dict(src=C + f + '.fbx', textured=True, tex=R + f'/cute/Textures/{f}_Texture.png', height=1.6, clips=c)
M = R + '/monsters/FBX/'
S['slime'] = dict(yaw=-90, src=M + 'Slime.fbx', clips=dict(idle='Slime_Idle', walk='Slime_Walk', attack='Slime_Attack', death='Slime_Death'))
S['dragon'] = dict(src=M + 'Dragon.fbx', armature='DragonArmature', fallback='Head', clips=dict(walk='Dragon_Flying', attack='Dragon_Attack', cast='Dragon_Attack2', death='Dragon_Death'))
# 무대 소품
D = R + '/dungeon/addons/kaykit_dungeon_remastered/Assets/gltf/'; B = R + '/medieval-builder-pack-10/Models/objects/gltf/'
P = R + '/spooktober-seasonal-pack-11/Models/gltf/'; V = R + '/mini-game-variety-pack-12/Models/gltf/'; N = R + '/nature/FBX/'
def st(names, folder, ext='.gltf.glb', pre=''):
    for n in names:
        f = folder + n + ext
        if not os.path.exists(f): f = folder + n + '.glb'
        S['p_' + pre + n] = dict(src=f, static=True, raw=True)
st('wall wall_half wall_corner_small wall_cracked wall_broken wall_gated wall_doorway_sides wall_archedwindow_gated barrier barrier_half barrier_column barrier_corner pillar pillar_decorated column barrel_large barrel_large_decorated barrel_small barrel_small_stack keg keg_decorated box_large box_small box_stacked crates_stacked chest chest_gold coin coin_stack_large coin_stack_medium coin_stack_small banner_red banner_blue banner_yellow banner_shield_red banner_patternA_red banner_triple_red torch_lit torch_mounted rubble_half rubble_large sword_shield sword_shield_gold table_medium_tablecloth_decorated_B table_small_decorated_A table_long_decorated_A stool chair trunk_large_A candle_triple floor_tile_large floor_wood_large floor_tile_big_grate stairs_wide shelf_large'.split(), D)
st('castle house market mill mine mountain watchtower well archeryrange barracks lumbermill farm_plot detail_treeA detail_treeB detail_treeC detail_forestA detail_forestB detail_hill detail_rocks detail_rocks_small wall_straight wall_corner wall_gate bridge'.split(), B, pre='m_')
st('candleBundle cauldron coffinA_bottom coffinA_top fence fenceDouble fencePost gravestone jackolantern_big jackolantern_small lampPost pumpkinLarge shrine treeA_graveyard treeB_graveyard treeC_graveyard treeD_graveyard detail_graveyard'.split(), P, pre='s_')
st('plantA_desert plantB_desert rocksA_desert rocksB_desert plantA_forest plantB_forest rocksA_forest rocksB_forest bomb_teamRed heart_teamRed diamond_teamBlue star lightning flag_teamRed target'.split(), V, pre='v_')
for n in ('Tree1', 'Tree2', 'Tree3', 'Tree4', 'Bush1', 'Bush2', 'Bush3', 'Rock1', 'Rock2', 'Rock3', 'Grass1', 'Grass2', 'Grass3'):
    S['p_n_' + n] = dict(src=N + n + '.fbx', static=True, raw=True)
json.dump(S, sys.stdout)
