// Mineria remota (punto 6). Descubre salas adyacentes minables, pide los creeps
// necesarios (reserver / remoteMiner / remoteHauler) y aporta utilidades de viaje
// y seguridad (huir si hay hostiles o si la sala es de otro jugador).
//
// Conservador a proposito: por defecto 1 sala remota (REMOTE_MAX). Sube el valor
// cuando la economia lo aguante.

var Cache = require('util.cache');
var body  = require('util.body');

var REMOTE_MAX = 1;      // nº maximo de salas remotas simultaneas
var MIN_RCL    = 3;      // no minar en remoto por debajo de este RCL

// --- utilidades de nombres de sala ---
function parseRoom(name){
    var m = /^([WE])(\d+)([NS])(\d+)$/.exec(name);
    if(!m){ return null; }
    return {x: parseInt(m[2], 10), y: parseInt(m[4], 10)};
}
function isHighway(name){
    var c = parseRoom(name);
    return c ? (c.x % 10 === 0 || c.y % 10 === 0) : false;
}
function isSKorCenter(name){
    var c = parseRoom(name);
    if(!c){ return false; }
    var mx = c.x % 10, my = c.y % 10;
    return (mx >= 4 && mx <= 6) && (my >= 4 && my <= 6);   // salas de Source Keeper y centro
}

function remoteMem(home, target){
    Memory.rooms = Memory.rooms || {};
    Memory.rooms[home] = Memory.rooms[home] || {};
    Memory.rooms[home].remotes = Memory.rooms[home].remotes || {};
    Memory.rooms[home].remotes[target] = Memory.rooms[home].remotes[target] || {};
    return Memory.rooms[home].remotes[target];
}

var remoteManager = {

    // Salas remotas objetivo (adyacentes, no highway, no SK, no peligrosas/bloqueadas)
    targets: function(room){
        return Cache.once('remoteTargets_' + room.name, function(){
            if(room.controller.level < MIN_RCL){ return []; }
            var me = room.controller.owner ? room.controller.owner.username : null;
            var exits = Game.map.describeExits(room.name) || {};
            var candidates = [];
            for(var dir in exits){
                var name = exits[dir];
                if(isHighway(name) || isSKorCenter(name)){ continue; }
                var mem = remoteMem(room.name, name);
                if(mem.blocked){ continue; }
                if(mem.dangerUntil && Game.time < mem.dangerUntil){ continue; }
                // Descartar por inteligencia del scout (ocupada por otro / con hostiles)
                var intel = Memory.intel && Memory.intel[name];
                if(intel && intel.owner && intel.owner !== me){ continue; }
                if(intel && intel.hostiles){ continue; }
                candidates.push(name);
            }
            return candidates.slice(0, REMOTE_MAX);
        });
    },

    countRemote: function(home, target, role){
        return _.filter(Game.creeps, c => c.memory.home === home &&
            c.memory.targetRoom === target && c.memory.role === role).length;
    },

    // Peticion de spawn remota de mayor prioridad (o null). budget = presupuesto de cuerpo.
    spawnRequest: function(room, budget){
        var targets = this.targets(room);
        for(var i = 0; i < targets.length; i++){
            var target = targets[i];
            var mem = remoteMem(room.name, target);
            var intel = Memory.intel && Memory.intel[target];
            var srcCount = mem.sources || (intel && intel.sources) || 1;

            var minerBody = body.remoteMiner(budget);
            if(minerBody.length && this.countRemote(room.name, target, 'remoteMiner') < srcCount){
                return {role: 'remoteMiner', target: target, body: minerBody};
            }
            var haulerBody = body.remoteHauler(budget);
            if(haulerBody.length && this.countRemote(room.name, target, 'remoteHauler') < srcCount){
                return {role: 'remoteHauler', target: target, body: haulerBody};
            }
            var reserverBody = body.reserver(budget);
            if(reserverBody.length && this.countRemote(room.name, target, 'reserver') < 1){
                return {role: 'reserver', target: target, body: reserverBody};
            }
        }
        return null;
    },

    // --- utilidades usadas por los roles remotos ---

    // Mueve el creep hacia el centro de otra sala. Devuelve true si sigue en transito.
    travel: function(creep, roomName){
        if(creep.room.name === roomName){ return false; }
        creep.travelTo(new RoomPosition(25, 25, roomName), {
            reusePath: 20, range: 20, visualizePathStyle: {stroke: '#ffffff'}
        });
        return true;
    },

    // Envia el creep de vuelta a su sala de origen
    goHome: function(creep){
        var home = creep.memory.home;
        var homeRoom = Game.rooms[home];
        var anchor = homeRoom && (homeRoom.storage || homeRoom.find(FIND_MY_SPAWNS)[0]);
        if(anchor){ creep.travelTo(anchor, {reusePath: 20}); }
        else { creep.travelTo(new RoomPosition(25, 25, home), {reusePath: 20, range: 20}); }
    },

    // Comprueba la sala remota: marca peligro/bloqueo y registra nº de fuentes.
    // Devuelve true si es seguro seguir operando.
    assess: function(creep){
        var mem = remoteMem(creep.memory.home, creep.memory.targetRoom);
        if(creep.room.find(FIND_HOSTILE_CREEPS).length){
            mem.dangerUntil = Game.time + 1000;
            return false;
        }
        var ctrl = creep.room.controller;
        if(ctrl && ctrl.owner && !ctrl.my){
            mem.blocked = true;
            return false;
        }
        mem.sources = creep.room.find(FIND_SOURCES).length;
        return true;
    },

    // Asigna al minero remoto una fuente libre de la sala remota
    assignSource: function(creep){
        var sources = creep.room.find(FIND_SOURCES);
        var taken = _.map(
            _.filter(Game.creeps, c => c.memory.role === 'remoteMiner' &&
                c.name !== creep.name && c.memory.targetRoom === creep.memory.targetRoom &&
                c.memory.sourceId),
            c => c.memory.sourceId
        );
        var free = _.filter(sources, s => taken.indexOf(s.id) === -1);
        var pool = free.length ? free : sources;
        var target = creep.pos.findClosestByPath(pool) || pool[0];
        creep.memory.sourceId = target ? target.id : undefined;
        return target;
    }
};

module.exports = remoteManager;
