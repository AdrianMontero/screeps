// Rutina compartida para rellenar de energia a un creep, priorizando la energia
// ya almacenada (contenedores / almacen) o tirada en el suelo antes de ponerse a
// minar. Asi los upgraders/builders/repairers no compiten con los mineros por las
// fuentes. (Puntos 3 y 4: reutilizar energia almacenada + logica compartida.)

var energyUtil = {

    /** @param {Creep} creep **/
    gather: function(creep){
        // 1. Contenedor o almacen con energia
        var store = creep.pos.findClosestByPath(FIND_STRUCTURES, {
            filter: s => (s.structureType === STRUCTURE_CONTAINER ||
                          s.structureType === STRUCTURE_STORAGE) &&
                         s.store[RESOURCE_ENERGY] > 0
        });
        if(store){
            if(creep.withdraw(store, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                creep.moveTo(store, {visualizePathStyle: {stroke: '#ffaa00'}});
            }
            return;
        }

        // 2. Energia tirada en el suelo (la que sueltan los mineros)
        var dropped = creep.pos.findClosestByPath(FIND_DROPPED_RESOURCES, {
            filter: r => r.resourceType === RESOURCE_ENERGY && r.amount >= 50
        });
        if(dropped){
            if(creep.pickup(dropped) === ERR_NOT_IN_RANGE){
                creep.moveTo(dropped, {visualizePathStyle: {stroke: '#ffaa00'}});
            }
            return;
        }

        // 3. Fallback: minar directamente de una fuente activa (arranque)
        var source = creep.pos.findClosestByPath(FIND_SOURCES_ACTIVE);
        if(source){
            if(creep.harvest(source) === ERR_NOT_IN_RANGE){
                creep.moveTo(source, {visualizePathStyle: {stroke: '#ffaa00'}});
            }
        }
    }
};

module.exports = energyUtil;
