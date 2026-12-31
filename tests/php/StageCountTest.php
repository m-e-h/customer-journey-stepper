<?php
/**
 * Publication checks for parsed Journey Stepper blocks.
 *
 * @package CustomerJourneyStepper
 */

use PHPUnit\Framework\TestCase;

/**
 * Tests the same direct child counts used by the renderer.
 */
final class StageCountTest extends TestCase {

	/**
	 * Build the relevant fields of a parsed stepper.
	 *
	 * @param int $count Number of stage children.
	 * @return array
	 */
	private function stepper( int $count ): array {
		$stage = array(
			'blockName'   => 'meh/journey-stage',
			'innerBlocks' => array(),
		);
		return array(
			'blockName'   => 'meh/journey-stepper',
			'innerBlocks' => array_fill( 0, $count, $stage ),
		);
	}

	/**
	 * A count of zero must be distinguishable from a valid result.
	 */
	public function test_stage_bounds(): void {
		foreach ( array( 0, 1, 2, 7 ) as $count ) {
			$this->assertSame( $count, meh_journey_stepper_invalid_count( array( $this->stepper( $count ) ) ) );
		}
		foreach ( range( 3, 6 ) as $count ) {
			$this->assertNull( meh_journey_stepper_invalid_count( array( $this->stepper( $count ) ) ) );
		}
	}

	/**
	 * Check later steppers inside containers and ignore indirect stages.
	 */
	public function test_nested_stepper_counts_only_direct_stages(): void {
		$stepper                  = $this->stepper( 2 );
		$stepper['innerBlocks'][] = array(
			'blockName'   => 'core/group',
			'innerBlocks' => $this->stepper( 1 )['innerBlocks'],
		);
		$group                    = array(
			'blockName'   => 'core/group',
			'innerBlocks' => array( $stepper ),
		);
		$this->assertSame( 2, meh_journey_stepper_invalid_count( array( $this->stepper( 6 ), $group ) ) );
	}
}
