// ============================================================================
//  IA de Screeps  -  arquitectura por modulos
//  Economia: mineros estaticos -> contenedores -> porteadores (logistica) ->
//  spawn/ext. Upgraders estaticos beben del controlador. Base auto-planificada
//  tipo bunker (manager.plan), defensa con torres/ramparts/defensores/safe mode,
//  links a RCL5, mineria remota con scouting, cuerpos escalables y cache por tick.
// ============================================================================

require('util.travel');   // parchea Creep.prototype.travelTo (punto 10)

var roleHarvester    = require('role.harvester');
var roleUpgrader     = require('role.upgrader');
var roleBuilder      = require('role.builder');
var roleRepairer     = require('role.repairer');
var roleMiner        = require('role.miner');
var roleHauler       = require('role.hauler');
var roleReserver     = require('role.reserver');
var roleRemoteMiner  = require('role.remoteMiner');
var roleRemoteHauler = require('role.remoteHauler');
var roleDefender     = require('role.defender');
var roleScout        = require('role.scout');

var body         = require('util.body');
var Cache        = require('util.cache');
var repair       = require('util.repair');
var construction = require('manager.construction');
var links        = require('manager.links');
var remote       = require('manager.remote');
var defense      = require('manager.defense');

var ROLES = {
    harvester: roleHarvester, upgrader: roleUpgrader, builder: roleBuilder,
    repairer: roleRepairer, miner: roleMiner, hauler: roleHauler,
    reserver: roleReserver, remoteMiner: roleRemoteMiner, remoteHauler: roleRemoteHauler,
    defender: roleDefender, scout: roleScout
};

module.exports.loop = function(){

    // --- Limpieza de memoria de creeps muertos ---
    for(var name in Memory.creeps){
        if(!Game.creeps[name]){ delete Memory.creeps[name]; }
    }

    var lowBucket = Game.cpu.bucket < 500;   // punto 12: modo ahorro de CPU

    // --- Gestion por sala (cada bloque protegido para no tumbar el bucle) ---
    for(var roomName in Game.rooms){
        var room = Game.rooms[roomName];
        if(!room.controller || !room.controller.my){ continue; }
        try {
            defendRoom(room);
            defense.run(room);
            links.run(room);
            if(!lowBucket && Game.time % 10 === 0){ construction.run(room); }
            manageSpawns(room, lowBucket);
            if(Game.time % 25 === 0){ logStats(room); }
        } catch(e){
            console.log('ERROR sala ' + roomName + ': ' + e + (e.stack ? '\n' + e.stack : ''));
        }
    }

    // --- Ejecutar el comportamiento de cada creep (protegido individualmente) ---
    for(var cname in Game.creeps){
        var creep = Game.creeps[cname];
        var role = ROLES[creep.memory.role];
        if(!role){ continue; }
        try { role.run(creep); }
        catch(e){ console.log('ERROR creep ' + cname + ' (' + creep.memory.role + '): ' + e); }
    }

    // --- Generar pixel con el excedente de CPU (punto 12) ---
    if(Game.cpu.bucket >= 10000 && typeof Game.cpu.generatePixel === 'function'){
        Game.cpu.generatePixel();
    }
};

// Torres: atacar al enemigo > curar creeps heridos > reparar criticas (sin vaciarse)
function defendRoom(room){
    var towers = room.find(FIND_MY_STRUCTURES, {filter: {structureType: STRUCTURE_TOWER}});
    for(var i = 0; i < towers.length; i++){
        var tower = towers[i];

        var hostile = tower.pos.findClosestByRange(FIND_HOSTILE_CREEPS);
        if(hostile){ tower.attack(hostile); continue; }

        var hurt = tower.pos.findClosestByRange(FIND_MY_CREEPS, {filter: c => c.hits < c.hitsMax});
        if(hurt){ tower.heal(hurt); continue; }

        if(tower.store[RESOURCE_ENERGY] > tower.store.getCapacity(RESOURCE_ENERGY) * 0.5){
            var damaged = repair.pick(room, tower.pos, false);   // solo criticas, no murallas
            if(damaged){ tower.repair(damaged); }
        }
    }
}

// Nº de porteadores segun distancia fuente->entrega (punto 3, distancias cacheadas)
function desiredHaulers(room){
    var sources = room.find(FIND_SOURCES);
    if(!sources.length){ return 0; }
    var dropoff = room.storage || room.find(FIND_MY_SPAWNS)[0];
    if(!dropoff){ return sources.length; }

    Memory.rooms = Memory.rooms || {};
    Memory.rooms[room.name] = Memory.rooms[room.name] || {};
    var mem = Memory.rooms[room.name];
    mem.haulDist = mem.haulDist || {};

    var carryNeeded = 0;
    for(var i = 0; i < sources.length; i++){
        var s = sources[i];
        if(mem.haulDist[s.id] === undefined){
            var path = dropoff.pos.findPathTo(s.pos, {ignoreCreeps: true, range: 1, swampCost: 2});
            mem.haulDist[s.id] = path.length || 25;
        }
        carryNeeded += 10 * 2 * mem.haulDist[s.id];
    }
    var carryParts = body.hauler(room.energyCapacityAvailable).filter(p => p === CARRY).length;
    return Math.max(1, Math.min(Math.ceil(carryNeeded / Math.max(50, carryParts * 50)), 8));
}

// Escalado dinamico de upgraders segun el excedente de energia (punto 13)
function desiredUpgraders(room){
    if(room.storage){
        var e = room.storage.store[RESOURCE_ENERGY];
        if(e > 200000){ return 4; }
        if(e > 50000){ return 3; }
        if(e < 10000){ return 1; }
        return 2;
    }
    return room.controller.level < 3 ? 1 : 2;
}

// Builders segun obras pendientes (punto 13)
function desiredBuilders(room){
    var sites = room.find(FIND_MY_CONSTRUCTION_SITES).length;
    return sites === 0 ? 0 : Math.min(1 + Math.floor(sites / 5), 3);
}

// Gestion de spawns con prioridades: defensa > arranque > economia > remoto
function manageSpawns(room, lowBucket){
    var spawn = room.find(FIND_MY_SPAWNS, {filter: s => !s.spawning})[0];
    if(!spawn){ return; }

    var nMiner  = Cache.count(room.name, 'miner');
    var nHauler = Cache.count(room.name, 'hauler');
    var nHarv   = Cache.count(room.name, 'harvester');

    var emergency = (nMiner + nHarv === 0) || (nHauler + nHarv === 0);
    var budget = emergency ? room.energyAvailable : room.energyCapacityAvailable;
    var sources = room.find(FIND_SOURCES).length;

    var plan = [];

    // Defensa: maxima prioridad, se spawnea con lo disponible para reaccionar ya
    var wantDef = defense.desiredDefenders(room);
    if(wantDef > 0){ plan.push({role: 'defender', want: wantDef, body: body.defender(room.energyAvailable)}); }

    if(emergency){ plan.push({role: 'harvester', want: 1, body: body.worker(budget)}); }
    plan.push({role: 'miner',    want: sources,               body: body.miner(budget)});
    plan.push({role: 'hauler',   want: desiredHaulers(room),  body: body.hauler(budget)});
    plan.push({role: 'upgrader', want: desiredUpgraders(room),body: body.worker(budget)});
    plan.push({role: 'builder',  want: desiredBuilders(room), body: body.worker(budget)});
    plan.push({role: 'repairer', want: 1,                     body: body.worker(budget)});
    if(room.controller.level >= 3 && !lowBucket){
        plan.push({role: 'scout', want: 1, body: body.scout()});
    }

    // Mineria remota: solo cuando el nucleo local ya esta cubierto
    var localReady = !emergency && nMiner >= sources && nHauler >= 1 && wantDef === 0;
    if(localReady && !lowBucket){
        var req = remote.spawnRequest(room, room.energyCapacityAvailable);
        if(req){ plan.push({role: req.role, remote: true, target: req.target, body: req.body}); }
    }

    for(var i = 0; i < plan.length; i++){
        var p = plan[i];
        var need = p.remote ? true : (Cache.count(room.name, p.role) < p.want);
        if(need && p.body.length > 0){
            var newName = p.role.charAt(0).toUpperCase() + p.role.slice(1) + Game.time;
            var mem = {role: p.role, home: room.name};
            if(p.remote){ mem.targetRoom = p.target; }
            if(spawn.spawnCreep(p.body, newName, {memory: mem}) === OK){
                console.log('Creando ' + p.role + (p.remote ? ('→' + p.target) : '') + ': ' + newName);
            }
            break;   // un unico intento de spawn por tick
        }
    }
}

function logStats(room){
    console.log('[' + room.name + '] RCL' + room.controller.level +
        ' E:' + room.energyAvailable + '/' + room.energyCapacityAvailable +
        ' bucket:' + Game.cpu.bucket +
        ' | min:' + Cache.count(room.name, 'miner') +
        ' port:' + Cache.count(room.name, 'hauler') +
        ' upg:' + Cache.count(room.name, 'upgrader') +
        ' bld:' + Cache.count(room.name, 'builder') +
        ' def:' + Cache.count(room.name, 'defender') +
        ' | remoto:' + (Cache.count(room.name, 'remoteMiner') + Cache.count(room.name, 'remoteHauler')) +
        ' res:' + Cache.count(room.name, 'reserver'));
}
