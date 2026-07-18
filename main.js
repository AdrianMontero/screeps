// ============================================================================
//  IA de Screeps  -  arquitectura por modulos
//  Economia: mineros estaticos (role.miner) llenan contenedores junto a las
//  fuentes; los porteadores (role.hauler) mueven esa energia al spawn/extensiones.
//  upgraders/builders/repairers cogen energia almacenada (util.energy).
//  Los cuerpos escalan con la energia de la sala (util.body) y la base se
//  auto-construye (manager.construction).
// ============================================================================

var roleHarvester = require('role.harvester');   // solo arranque / emergencia
var roleUpgrader  = require('role.upgrader');
var roleBuilder   = require('role.builder');
var roleRepairer  = require('role.repairer');
var roleMiner     = require('role.miner');
var roleHauler    = require('role.hauler');
var body          = require('util.body');
var construction  = require('manager.construction');

// Cuenta los creeps de un rol en una sala
function countRole(room, role){
    return _.filter(Game.creeps,
        c => c.memory.role === role && c.room.name === room.name).length;
}

module.exports.loop = function(){

    // --- Limpieza de memoria de creeps muertos ---
    for(var name in Memory.creeps){
        if(!Game.creeps[name]){
            delete Memory.creeps[name];
            console.log('Borrando memoria de creep inexistente:', name);
        }
    }

    // --- Gestion por sala: defensa, construccion y spawn ---
    for(var roomName in Game.rooms){
        var room = Game.rooms[roomName];
        if(!room.controller || !room.controller.my){ continue; }

        defendRoom(room);

        // Auto-construccion cada 10 ticks (ahorra CPU)
        if(Game.time % 10 === 0){
            construction.run(room);
        }

        manageSpawns(room);

        // Resumen de poblacion cada 25 ticks
        if(Game.time % 25 === 0){
            console.log('[' + roomName + '] RCL' + room.controller.level +
                ' E:' + room.energyAvailable + '/' + room.energyCapacityAvailable +
                ' | mineros:' + countRole(room, 'miner') +
                ' porteadores:' + countRole(room, 'hauler') +
                ' upgraders:' + countRole(room, 'upgrader') +
                ' builders:' + countRole(room, 'builder') +
                ' repairers:' + countRole(room, 'repairer') +
                ' harvesters:' + countRole(room, 'harvester'));
        }
    }

    // --- Ejecutar el comportamiento de cada creep ---
    for(var cname in Game.creeps){
        var creep = Game.creeps[cname];
        switch(creep.memory.role){
            case 'harvester': roleHarvester.run(creep); break;
            case 'miner':     roleMiner.run(creep);     break;
            case 'hauler':    roleHauler.run(creep);    break;
            case 'upgrader':  roleUpgrader.run(creep);  break;
            case 'builder':   roleBuilder.run(creep);   break;
            case 'repairer':  roleRepairer.run(creep);  break;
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

        // Reparar solo si a la torre le sobra energia (deja reserva para defensa)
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

// Gestion de spawns: poblacion objetivo con cuerpos escalables (punto 1) y
// arranque de emergencia si se cae la economia.
function manageSpawns(room){
    var spawn = room.find(FIND_MY_SPAWNS, {filter: s => !s.spawning})[0];
    if(!spawn){ return; }

    var nMiner  = countRole(room, 'miner');
    var nHauler = countRole(room, 'hauler');
    var nHarv   = countRole(room, 'harvester');

    // Emergencia: sin recolectores, o sin nadie que lleve energia al spawn.
    // En ese caso usamos un harvester barato dimensionado a la energia disponible.
    var emergency = (nMiner + nHarv === 0) || (nHauler + nHarv === 0);
    var budget = emergency ? room.energyAvailable : room.energyCapacityAvailable;

    var sources = room.find(FIND_SOURCES).length;
    var sites   = room.find(FIND_MY_CONSTRUCTION_SITES).length;

    // Prioridad de spawn (de mas a menos importante)
    var plan = [];
    if(emergency){ plan.push({role: 'harvester', want: 1, body: body.worker(budget)}); }
    plan.push({role: 'miner',    want: sources,             body: body.miner(budget)});
    plan.push({role: 'hauler',   want: sources,             body: body.hauler(budget)});
    plan.push({role: 'upgrader', want: 2,                   body: body.worker(budget)});
    plan.push({role: 'builder',  want: sites > 0 ? 2 : 0,   body: body.worker(budget)});
    plan.push({role: 'repairer', want: 1,                   body: body.worker(budget)});

    for(var i = 0; i < plan.length; i++){
        var p = plan[i];
        if(countRole(room, p.role) < p.want && p.body.length > 0){
            var newName = p.role.charAt(0).toUpperCase() + p.role.slice(1) + Game.time;
            if(spawn.spawnCreep(p.body, newName, {memory: {role: p.role}}) === OK){
                console.log('Creando ' + p.role + ': ' + newName + ' [' + p.body + ']');
            }
            break;   // un unico intento de spawn por tick (esperamos si falta energia)
        }
    }
}
