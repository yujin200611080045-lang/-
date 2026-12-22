import test from 'node:test';
import assert from 'node:assert/strict';
import {openingDimensions,openingSizeFields} from './build-plan.mjs';
import {frameStyles} from './build-materials.mjs';
test('panoramic glazing uses near full floor height without changing standard windows',()=>{assert.ok(frameStyles.panoramic);const regular=openingDimensions({type:'window',openingHeight:2.4},2.7,3.2),full=openingDimensions({type:'window',frame:'panoramic',width:3,openingHeight:2.4},2.7,3.2);assert.equal(regular.low,.76);assert.equal(full.low,.06);assert.ok(full.height>2.3);assert.equal(full.width,3);assert.equal(openingSizeFields({type:'window',frame:'panoramic',openingHeight:2.4}).openingHeight,2.4);assert.equal(openingSizeFields({type:'window',openingHeight:2.4}).openingHeight,1.45)});
