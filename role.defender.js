// Defensor (punto 7): ataca a distancia a los creeps hostiles de su sala. Si no
// hay enemigos, se agrupa cerca del spawn a la espera.

var roleDefender = {

    /** @param {Creep} creep **/
    run: function(creep){
        var hostile = creep.pos.findClosestByRange(FIND_HOSTILE_CREEPS);

        if(!hostile){
            var spawn = creep.room.find(FIND_MY_SPAWNS)[0];
            if(spawn && !creep.pos.inRangeTo(spawn, 3)){
                creep.travelTo(spawn, {range: 3});
            }
            return;
        }

        var range = creep.pos.getRangeTo(hostile);
        if(range <= 1){
            creep.rangedMassAttack();           // pegados: daño en area
        } else {
            creep.rangedAttack(hostile);
        }
        // Mantenerse a distancia de tiro (3)
        if(range > 3){
            creep.travelTo(hostile, {range: 3, reusePath: 0});
        }
    }
};

module.exports = roleDefender;
