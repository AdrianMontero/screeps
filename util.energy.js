// Rutina compartida para rellenar de energia a un creep (puntos 3 y 4).
// Prioriza energia ya almacenada en contenedores DE FUENTE o en el almacen
// (nunca del contenedor del controlador, que es solo para los upgraders) y la
// energia tirada en el suelo; solo mina como ultimo recurso.

var S = require('util.structures');

var energyUtil = {

    /** @param {Creep} creep **/
    gather: function(creep){
        // 1. Contenedores de fuente / almacen con energia
        var pools = S.sourceContainers(creep.room).filter(c => c.store[RESOURCE_ENERGY] > 0);
        if(creep.room.storage && creep.room.storage.store[RESOURCE_ENERGY] > 0){
            pools.push(creep.room.storage);
        }
        if(pools.length){
            var pool = creep.pos.findClosestByPath(pools);
            if(pool){
                if(creep.withdraw(pool, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.travelTo(pool, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
                }
                return;
            }
        }

        // 2. Energia tirada en el suelo (la que sueltan los mineros)
        var dropped = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
            filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= 50
        });
        if(dropped){
            if(creep.pickup(dropped) === ERR_NOT_IN_RANGE){
                creep.travelTo(dropped, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
            }
            return;
        }

        // 3. Fallback: minar directamente de una fuente activa (arranque)
        var source = creep.pos.findClosestByPath(FIND_SOURCES_ACTIVE);
        if(source){
            if(creep.harvest(source) === ERR_NOT_IN_RANGE){
                creep.travelTo(source, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 10});
            }
        }
    }
};

module.exports = energyUtil;
