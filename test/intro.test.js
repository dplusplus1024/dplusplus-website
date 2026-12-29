import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3} from 'three'
import {batch, group} from '../intro/studio.js'

test('preparing the intro in slices leaves every pin attached to its moving part', () => {
  const root = new Group()
  root.rotation.x = .16
  const carrier = group(root, 1, 2, 3, true)
  carrier.rotation.z = .25
  const cpu = group(carrier, 12, -3, 17, true)
  const pins = group(cpu, 0, 2, 0)
  const pin = new BoxGeometry(.5, 2, .5)
  const gold = new MeshStandardMaterial()
  for (let i = 0; i < 100; i++) {
    const mesh = new Mesh(pin, gold)
    mesh.position.set(i % 10, 0, Math.floor(i / 10))
    pins.add(mesh)
  }
  const vertices = () => {
    root.updateMatrixWorld(true)
    const points = []
    root.traverse(node => {
      if (!node.isMesh) return
      const position = node.geometry.attributes.position
      for (let i = 0; i < position.count; i++) {
        points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld))
      }
    })
    return points
  }
  cpu.rotation.y = .8
  const expected = vertices()
  cpu.rotation.y = -.1
  const work = batch(root)
  assert.equal(work.next().done, false)
  while (!work.next().done) { /* drain the remaining slices */ }
  cpu.rotation.y = .8
  const actual = vertices()
  assert.equal(actual.length, expected.length)
  assert.ok(actual.every((v, i) => v.distanceTo(expected[i]) < .00001))
  assert.equal(cpu.children.filter(child => child.isMesh).length, 1)
})
