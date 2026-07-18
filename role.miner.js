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

        // Contenedor pegado a la fuente (si ya se ha construido)
        var container = source.pos.findInRange(FIND_STRUCTURES, 1, {
            filter: s => s.structureType === STRUCTURE_CONTAINER
        })[0];

        if(container){
            // Colocarse justo encima del contenedor
            if(!creep.pos.isEqualTo(container.pos)){
                creep.moveTo(container, {visualizePathStyle: {stroke: '#ffaa00'}});
                return;
            }
        } else if(!creep.pos.inRangeTo(source, 1)){
            // Todavia sin contenedor: ponerse al lado de la fuente
            creep.moveTo(source, {visualizePathStyle: {stroke: '#ffaa00'}});
            return;
        }

        // Minar
        creep.harvest(source);

        // Si hay contenedor y llevamos algo encima, depositarlo dentro
        if(container && creep.store[RESOURCE_ENERGY] > 0){
            creep.transfer(container, RESOURCE_ENERGY);
        }
    }
};

module.exports = roleMiner;
