// Minero estatico (punto 2): se asigna a una fuente, se coloca sobre su
// contenedor (si existe) y mina sin parar, depositando la energia en el
// contenedor. Los porteadores se encargan de moverla.

// Asigna al creep una fuente todavia sin minero (o la mas cercana si todas ocupadas)
function assignSource(creep){
    var sources = creep.room.find(FIND_SOURCES);
    var taken = _.map(
        _.filter(Game.creeps, c => c.memory.role === 'miner' &&
                                   c.name !== creep.name && c.memory.sourceId),
        c => c.memory.sourceId
    );
    var free = _.filter(sources, s => taken.indexOf(s.id) === -1);
    var pool = free.length ? free : sources;
    var target = creep.pos.findClosestByPath(pool) || pool[0];
    creep.memory.sourceId = target ? target.id : undefined;
    return target;
}

var roleMiner = {

    /** @param {Creep} creep **/
    run: function(creep){
        var source = creep.memory.sourceId ? Game.getObjectById(creep.memory.sourceId) : null;
        if(!source){ source = assignSource(creep); }
        if(!source){ return; }

        // Contenedor pegado a la fuente (buffer para los porteadores)
        var container = source.pos.findInRange(FIND_STRUCTURES, 1, {
            filter: s => s.structureType === STRUCTURE_CONTAINER
        })[0];

        if(container){
            // Colocarse justo encima del contenedor
            if(!creep.pos.isEqualTo(container.pos)){
                creep.travelTo(container, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 20});
                return;
            }
        } else if(!creep.pos.inRangeTo(source, 1)){
            // Todavia sin contenedor: ponerse al lado de la fuente
            creep.travelTo(source, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 20});
            return;
        }

        // Minar
        creep.harvest(source);

        // Depositar lo que llevemos: primero llenar el contenedor (buffer para los
        // porteadores -> spawn); el SOBRANTE va al link contiguo (junto al minero),
        // que lo envia a los upgraders. El link se busca a rango 1 del propio creep.
        if(creep.store[RESOURCE_ENERGY] > 0){
            if(container && container.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                creep.transfer(container, RESOURCE_ENERGY);
            } else {
                var link = creep.pos.findInRange(FIND_STRUCTURES, 1, {
                    filter: s => s.structureType === STRUCTURE_LINK &&
                                 s.store.getFreeCapacity(RESOURCE_ENERGY) > 0
                })[0];
                if(link){ creep.transfer(link, RESOURCE_ENERGY); }
            }
        }
    }
};

module.exports = roleMiner;
