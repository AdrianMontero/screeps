// Porteador (puntos 1 y 2): recoge energia de los contenedores DE FUENTE / suelo
// y la reparte por prioridad: spawn+extensiones+torres -> contenedor del
// controlador (para los upgraders) -> almacen (sobrante). Si el lado del spawn
// necesita energia y no hay otra fuente, la saca del almacen.

var S = require('util.structures');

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
            this.deliver(creep);
        } else {
            this.collect(creep);
        }
    },

    deliver: function(creep){
        // 1. spawn / extension / torre que necesiten energia (el mas cercano)
        var target = creep.pos.findClosestByPath(S.fillTargets(creep.room));

        // 2. contenedor del controlador (para alimentar a los upgraders)
        if(!target){
            var supply = S.controllerSupply(creep.room);
            if(supply && supply.structureType === STRUCTURE_CONTAINER &&
               supply.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                target = supply;
            }
        }

        // 3. almacen (sobrante)
        if(!target && creep.room.storage &&
           creep.room.storage.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
            target = creep.room.storage;
        }

        if(target){
            if(creep.transfer(target, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                creep.moveTo(target, {visualizePathStyle: {stroke: '#ffffff'}, reusePath: 10});
            }
        }
    },

    collect: function(creep){
        // 1. Energia tirada en el suelo (se degrada, prioritaria)
        var dropped = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
            filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= 50
        });
        if(dropped){
            if(creep.pickup(dropped) === ERR_NOT_IN_RANGE){
                creep.moveTo(dropped, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
            }
            return;
        }

        // 2. Contenedor de fuente con mas energia acumulada
        var containers = S.sourceContainers(creep.room).filter(c => c.store[RESOURCE_ENERGY] > 0);
        if(containers.length){
            var best = containers.reduce((a, b) =>
                b.store[RESOURCE_ENERGY] > a.store[RESOURCE_ENERGY] ? b : a);
            if(creep.withdraw(best, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                creep.moveTo(best, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
            }
            return;
        }

        // 3. Sacar del almacen SOLO si el lado del spawn necesita energia (punto 2).
        //    Asi la energia guardada no se queda atrapada, sin crear bucles.
        if(creep.room.storage && creep.room.storage.store[RESOURCE_ENERGY] > 0 &&
           S.fillTargets(creep.room).length > 0){
            if(creep.withdraw(creep.room.storage, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                creep.moveTo(creep.room.storage, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
            }
        }
    }
};

module.exports = roleHauler;
