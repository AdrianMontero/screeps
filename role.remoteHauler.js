// Porteador remoto (punto 6): recoge la energia que sueltan los mineros remotos
// (o de un contenedor remoto) y la trae a la sala de origen, al almacen o al
// spawn/extensiones.

var remote = require('manager.remote');
var S = require('util.structures');

var roleRemoteHauler = {

    /** @param {Creep} creep **/
    run: function(creep){
        var home = creep.memory.home;
        var target = creep.memory.targetRoom;

        if(creep.memory.delivering && creep.store[RESOURCE_ENERGY] === 0){
            creep.memory.delivering = false;
        }
        if(!creep.memory.delivering && creep.store.getFreeCapacity() === 0){
            creep.memory.delivering = true;
        }

        if(creep.memory.delivering){
            // Volver a casa y descargar
            if(creep.room.name !== home){ remote.travel(creep, home); return; }

            var dest = null;
            if(creep.room.storage && creep.room.storage.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                dest = creep.room.storage;
            } else {
                dest = creep.pos.findClosestByPath(S.fillTargets(creep.room));
            }
            if(dest){
                if(creep.transfer(dest, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.travelTo(dest, {reusePath: 15, visualizePathStyle: {stroke: '#ffffff'}});
                }
            }
        } else {
            // Ir a la sala remota a recoger
            if(creep.room.name !== target){ remote.travel(creep, target); return; }
            if(!remote.assess(creep)){ remote.goHome(creep); return; }

            var dropped = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
                filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= 50
            });
            if(dropped){
                if(creep.pickup(dropped) === ERR_NOT_IN_RANGE){
                    creep.travelTo(dropped, {reusePath: 15, visualizePathStyle: {stroke: '#ffaa00'}});
                }
                return;
            }

            var container = creep.pos.findClosestByPath(FIND_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_CONTAINER && s.store[RESOURCE_ENERGY] > 0
            });
            if(container){
                if(creep.withdraw(container, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.travelTo(container, {reusePath: 15, visualizePathStyle: {stroke: '#ffaa00'}});
                }
            }
        }
    }
};

module.exports = roleRemoteHauler;
