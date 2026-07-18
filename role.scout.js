// Explorador (punto 14): recorre las salas adyacentes a su base, registra
// inteligencia (fuentes, dueño/reserva, hostiles) en Memory.intel y sigue a la
// siguiente sala menos vista. Esa intel la aprovecha la mineria remota.

function recordIntel(room){
    Memory.intel = Memory.intel || {};
    var ctrl = room.controller;
    var owner = null;
    if(ctrl){
        if(ctrl.owner){ owner = ctrl.owner.username; }
        else if(ctrl.reservation){ owner = ctrl.reservation.username; }
    }
    Memory.intel[room.name] = {
        t: Game.time,
        sources: room.find(FIND_SOURCES).length,
        owner: owner,
        hostiles: room.find(FIND_HOSTILE_CREEPS).length
    };
}

function pickNext(homeName){
    var exits = Game.map.describeExits(homeName) || {};
    var names = [];
    for(var dir in exits){ names.push(exits[dir]); }
    if(!names.length){ return null; }
    Memory.intel = Memory.intel || {};
    // la menos vista recientemente (o nunca)
    names.sort((a, b) =>
        ((Memory.intel[a] && Memory.intel[a].t) || 0) -
        ((Memory.intel[b] && Memory.intel[b].t) || 0));
    return names[0];
}

var roleScout = {

    /** @param {Creep} creep **/
    run: function(creep){
        // Al llegar a la sala objetivo, registrar intel y elegir la siguiente
        if(!creep.memory.targetRoom || creep.room.name === creep.memory.targetRoom){
            recordIntel(creep.room);
            creep.memory.targetRoom = pickNext(creep.memory.home) || creep.memory.targetRoom;
        }
        var target = creep.memory.targetRoom;
        if(target && creep.room.name !== target){
            creep.travelTo(new RoomPosition(25, 25, target), {range: 22, reusePath: 30});
        }
    }
};

module.exports = roleScout;
