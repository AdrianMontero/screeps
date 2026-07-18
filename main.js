// ============================================================================
//  IA de Screeps  -  arquitectura por modulos
//  Economia: mineros estaticos -> contenedores -> porteadores -> spawn/ext.
//  Upgraders estaticos beben del contenedor/link del controlador. Los cuerpos
//  escalan con la energia (util.body), la base se auto-construye
//  (manager.construction), los links se activan a RCL5 (manager.links) y se
//  minan salas vecinas (manager.remote). Conteos cacheados por tick (util.cache).
// ============================================================================

var roleHarvester   = require('role.harvester');    // solo arranque / emergencia
var roleUpgrader    = require('role.upgrader');
var roleBuilder     = require('role.builder');
var roleRepairer    = require('role.repairer');
var roleMiner       = require('role.miner');
var roleHauler      = require('role.hauler');
var roleReserver    = require('role.reserver');
var roleRemoteMiner = require('role.remoteMiner');
var roleRemoteHauler= require('role.remoteHauler');

var body         = require('util.body');
var Cache        = require('util.cache');
var construction = require('manager.construction');
var links        = require('manager.links');
var remote       = require('manager.remote');

module.exports.loop = function(){

    // --- Limpieza de memoria de creeps muertos ---
    for(var name in Memory.creeps){
        if(!Game.creeps[name]){
            delete Memory.creeps[name];
            console.log('Borrando memoria de creep inexistente:', name);
        }
    }

    // --- Gestion por sala ---
    for(var roomName in Game.rooms){
        var room = Game.rooms[roomName];
        if(!room.controller || !room.controller.my){ continue; }

        defendRoom(room);
        links.run(room);

        // Auto-construccion cada 10 ticks (ahorra CPU)
        if(Game.time % 10 === 0){ construction.run(room); }

        manageSpawns(room);

        // Resumen de poblacion cada 25 ticks
        if(Game.time % 25 === 0){ logStats(room); }
    }

    // --- Ejecutar el comportamiento de cada creep ---
    for(var cname in Game.creeps){
        var creep = Game.creeps[cname];
        switch(creep.memory.role){
            case 'harvester':    roleHarvester.run(creep);    break;
            case 'miner':        roleMiner.run(creep);        break;
            case 'hauler':       roleHauler.run(creep);       break;
            case 'upgrader':     roleUpgrader.run(creep);     break;
            case 'builder':      roleBuilder.run(creep);      break;
            case 'repairer':     roleRepairer.run(creep);     break;
            case 'reserver':     roleReserver.run(creep);     break;
            case 'remoteMiner':  roleRemoteMiner.run(creep);  break;
            case 'remoteHauler': roleRemoteHauler.run(creep); break;
        }
    }
};

// Torres: atacar al enemigo > curar creeps heridos > reparar (sin vaciarse del todo)
function defendRoom(room){
    var towers = room.find(FIND_MY_STRUCTURES, {filter: {structureType: STRUCTURE_TOWER}});
    for(var i = 0; i < towers.length; i++){
        var tower = towers[i];

        var hostile = tower.pos.findClosestByRange(FIND_HOSTILE_CREEPS);
        if(hostile){ tower.attack(hostile); continue; }

        var hurt = tower.pos.findClosestByRange(FIND_MY_CREEPS, {filter: c => c.hits < c.hitsMax});
        if(hurt){ tower.heal(hurt); continue; }

        if(tower.store[RESOURCE_ENERGY] > tower.store.getCapacity(RESOURCE_ENERGY) * 0.5){
            var damaged = tower.pos.findClosestByRange(FIND_STRUCTURES, {
                filter: s => s.hits < s.hitsMax &&
                             s.structureType !== STRUCTURE_WALL &&
                             s.structureType !== STRUCTURE_RAMPART
            });
            if(damaged){ tower.repair(damaged); }
        }
    }
}

// Nº de porteadores necesarios segun la distancia fuente->entrega (punto 3).
// throughput/porteador = capacidad / (2 * distancia). Distancias cacheadas en Memory.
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
        carryNeeded += 10 * 2 * mem.haulDist[s.id];   // produccion(10/tick) x ida y vuelta
    }

    var carryParts = body.hauler(room.energyCapacityAvailable).filter(p => p === CARRY).length;
    var haulerCap = Math.max(50, carryParts * 50);
    return Math.max(1, Math.min(Math.ceil(carryNeeded / haulerCap), 8));
}

// Gestion de spawns: poblacion objetivo con cuerpos escalables (punto 1) y
// arranque de emergencia. Los creeps remotos (punto 6) se piden al final.
function manageSpawns(room){
    var spawn = room.find(FIND_MY_SPAWNS, {filter: s => !s.spawning})[0];
    if(!spawn){ return; }

    var nMiner  = Cache.count(room.name, 'miner');
    var nHauler = Cache.count(room.name, 'hauler');
    var nHarv   = Cache.count(room.name, 'harvester');

    var emergency = (nMiner + nHarv === 0) || (nHauler + nHarv === 0);
    var budget = emergency ? room.energyAvailable : room.energyCapacityAvailable;

    var sources = room.find(FIND_SOURCES).length;
    var sites   = room.find(FIND_MY_CONSTRUCTION_SITES).length;

    var plan = [];
    if(emergency){ plan.push({role: 'harvester', want: 1, body: body.worker(budget)}); }
    plan.push({role: 'miner',    want: sources,            body: body.miner(budget)});
    plan.push({role: 'hauler',   want: desiredHaulers(room), body: body.hauler(budget)});
    plan.push({role: 'upgrader', want: 2,                  body: body.worker(budget)});
    plan.push({role: 'builder',  want: sites > 0 ? 2 : 0,  body: body.worker(budget)});
    plan.push({role: 'repairer', want: 1,                  body: body.worker(budget)});

    // Mineria remota: solo cuando el nucleo local ya esta cubierto
    var localReady = !emergency && nMiner >= sources && nHauler >= 1;
    if(localReady){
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
        ' | min:' + Cache.count(room.name, 'miner') +
        ' port:' + Cache.count(room.name, 'hauler') +
        ' upg:' + Cache.count(room.name, 'upgrader') +
        ' bld:' + Cache.count(room.name, 'builder') +
        ' rep:' + Cache.count(room.name, 'repairer') +
        ' harv:' + Cache.count(room.name, 'harvester') +
        ' | remoto min:' + Cache.count(room.name, 'remoteMiner') +
        ' port:' + Cache.count(room.name, 'remoteHauler') +
        ' res:' + Cache.count(room.name, 'reserver'));
}
