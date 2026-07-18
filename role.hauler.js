// Porteador (punto 2): recoge energia de los contenedores/suelo junto a las
// fuentes y la reparte a spawn, extensiones y torres; el sobrante va al almacen.

var roleHauler = {

    /** @param {Creep} creep **/
    run: function(creep){
        // Maquina de estados: recoger <-> repartir
        if(creep.memory.delivering && creep.store[RESOURCE_ENERGY] === 0){
            creep.memory.delivering = false;
            creep.say('🔄');
        }
        if(!creep.memory.delivering && creep.store.getFreeCapacity() === 0){
            creep.memory.delivering = true;
            creep.say('🚚');
        }

        if(creep.memory.delivering){
            // 1. spawn / extension / torre que necesiten energia (el mas cercano)
            var target = creep.pos.findClosestByPath(FIND_MY_STRUCTURES, {
                filter: s => (s.structureType === STRUCTURE_SPAWN ||
                              s.structureType === STRUCTURE_EXTENSION ||
                              s.structureType === STRUCTURE_TOWER) &&
                             s.store.getFreeCapacity(RESOURCE_ENERGY) > 0
            });
            // 2. si todo esta lleno, guardar el sobrante en el almacen
            if(!target && creep.room.storage &&
               creep.room.storage.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                target = creep.room.storage;
            }
            if(target){
                if(creep.transfer(target, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.moveTo(target, {visualizePathStyle: {stroke: '#ffffff'}});
                }
            }
        } else {
            // Recoger: primero la energia tirada en el suelo (se degrada con el tiempo)
            var dropped = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
                filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= 50
            });
            if(dropped){
                if(creep.pickup(dropped) === ERR_NOT_IN_RANGE){
                    creep.moveTo(dropped, {visualizePathStyle: {stroke: '#ffaa00'}});
                }
                return;
            }
            // Luego el contenedor que mas energia tenga acumulada
            var containers = creep.room.find(FIND_STRUCTURES, {
                filter: s => s.structureType === STRUCTURE_CONTAINER &&
                             s.store[RESOURCE_ENERGY] > 0
            });
            if(containers.length){
                var best = containers.reduce((a, b) =>
                    b.store[RESOURCE_ENERGY] > a.store[RESOURCE_ENERGY] ? b : a);
                if(creep.withdraw(best, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.moveTo(best, {visualizePathStyle: {stroke: '#ffaa00'}});
                }
            }
        }
    }
};

module.exports = roleHauler;
