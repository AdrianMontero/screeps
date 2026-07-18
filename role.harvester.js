/**
 * Elige la fuente de la sala mas cercana a un deposito de energia que
 * todavia necesite energia (spawn / extension / torre vacios), para que
 * el trayecto de reparto posterior sea lo mas corto posible.
 * @param {Creep} creep
 * @returns {Source|undefined}
 */
function chooseSource(creep) {
    var sources = creep.room.find(FIND_SOURCES);

    // Si solo hay una fuente (o ninguna) no hay nada que elegir
    if(sources.length <= 1) {
        return sources[0];
    }

    // Depositos que todavia tienen hueco (los mismos a los que repartimos)
    var deposits = creep.room.find(FIND_STRUCTURES, {
        filter: (s) => (s.structureType == STRUCTURE_SPAWN ||
                        s.structureType == STRUCTURE_EXTENSION ||
                        s.structureType == STRUCTURE_TOWER) &&
                        s.store.getFreeCapacity(RESOURCE_ENERGY) > 0
    });

    // Si no hay ningun deposito que llenar, usar la fuente mas cercana al creep
    if(deposits.length == 0) {
        return creep.pos.findClosestByRange(sources);
    }

    // Elegir la fuente cuyo deposito vacio mas cercano este a menor distancia
    var best = sources[0];
    var bestDist = Infinity;
    for(var i = 0; i < sources.length; i++) {
        var nearestDeposit = sources[i].pos.findClosestByRange(deposits);
        var dist = sources[i].pos.getRangeTo(nearestDeposit);
        if(dist < bestDist) {
            bestDist = dist;
            best = sources[i];
        }
    }
    return best;
}

var roleHarvester = {

    /** @param {Creep} creep **/
    run: function(creep) {
        if(creep.store.getFreeCapacity() > 0) {
            // Fase de recoleccion: mantenemos la fuente elegida durante todo el viaje
            var source = creep.memory.sourceId ? Game.getObjectById(creep.memory.sourceId) : null;
            if(!source) {
                source = chooseSource(creep);
                creep.memory.sourceId = source ? source.id : undefined;
            }
            if(source) {
                if(creep.harvest(source) == ERR_NOT_IN_RANGE) {
                    creep.travelTo(source);
                }
            }
        }
        else {
            // Fase de reparto: al deposito vacio mas cercano; olvidamos la fuente
            delete creep.memory.sourceId;
            var target = creep.pos.findClosestByRange(FIND_STRUCTURES, {
                    filter: (structure) => {
                        return (structure.structureType == STRUCTURE_EXTENSION ||
                                structure.structureType == STRUCTURE_SPAWN ||
                                structure.structureType == STRUCTURE_TOWER) &&
                                structure.store.getFreeCapacity(RESOURCE_ENERGY) > 0;
                    }
            });
            if(target) {
                if(creep.transfer(target, RESOURCE_ENERGY) == ERR_NOT_IN_RANGE) {
                    creep.travelTo(target);
                }
            }
        }
    }
};

module.exports = roleHarvester;
