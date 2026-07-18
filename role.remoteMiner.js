// Minero remoto (punto 6): viaja a la sala remota, se asigna una fuente y mina.
// No lleva CARRY: suelta la energia en el suelo para el porteador remoto.

var remote = require('manager.remote');

var roleRemoteMiner = {

    /** @param {Creep} creep **/
    run: function(creep){
        var target = creep.memory.targetRoom;
        if(creep.room.name !== target){ remote.travel(creep, target); return; }
        if(!remote.assess(creep)){ remote.goHome(creep); return; }

        var source = creep.memory.sourceId ? Game.getObjectById(creep.memory.sourceId) : null;
        if(!source){ source = remote.assignSource(creep); }
        if(!source){ return; }

        if(creep.harvest(source) === ERR_NOT_IN_RANGE){
            creep.travelTo(source, {reusePath: 20, visualizePathStyle: {stroke: '#ffaa00'}});
        }
    }
};

module.exports = roleRemoteMiner;
