<?php
/**
 * Flavor Like AJAX Listener
 * // @echo HEADER
 */

// If this file is called directly, abort.
if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
* Base AJAX class
*/
abstract class flavor_like_ajax_listener_base{

	/**
	* Form Data
	*/
	public $data;

	/**
	* User info
	*/
	public $user;

	/**
	* Settings Type
	*/
	public $settings_type;

	public function __construct(){
		$this->setUser();
	}

	/**
	 * Set data
	 *
	 * @return void
	 */
    public function setData( $data ) {
        $this->data = $data;
	}

	/**
	 * Set data
	 *
	 * @return void
	 */
    public function getData( $data ) {
        return $this->data;
    }

	/**
	 * Set current user id if exist
	 *
	 * @return void
	 */
	protected function setUser(){
		$this->user = is_user_logged_in() ? get_current_user_id() : false;
	}

	/**
	* Send an Error Response
	*
	* @param string $error
	*/
	protected function sendError( $error = null ){
		$error = ! empty( $error ) ? $error : esc_html__( 'There was an error processing the request.', 'flavor-like' );
		return wp_send_json_error( $error );
	}

	/**
	 * Send a response
	 *
	 * @param array $response
	 */
	protected function response( $response ){
		return wp_send_json_success( $response );
	}

	/**
	 * Verify that the target entity exists and is readable by the current visitor.
	 *
	 * @param string $item_type Resolved item type (e.g. 'post', 'comment', 'topic', 'activity').
	 * @param int    $item_id   Target item ID.
	 * @return bool
	 */
	protected function isValidTargetEntity( $item_type, $item_id ) {
		$item_id = absint( $item_id );
		if ( $item_id <= 0 ) {
			return false;
		}

		$is_valid = true;

		switch ( $item_type ) {
			case 'post':
			case 'topic':
				if ( function_exists( 'get_post' ) ) {
					$post = get_post( $item_id );
					if ( ! $post ) {
						$is_valid = false;
					} else {
						$status = isset( $post->post_status ) ? $post->post_status : '';
						if ( 'publish' !== $status && 'inherit' !== $status ) {
							$is_valid = function_exists( 'current_user_can' ) && current_user_can( 'read_post', $item_id );
						}
					}
				}
				break;

			case 'comment':
				if ( function_exists( 'get_comment' ) ) {
					$comment = get_comment( $item_id );
					if ( ! $comment ) {
						$is_valid = false;
					} elseif ( function_exists( 'wp_get_comment_status' ) ) {
						$c_status = wp_get_comment_status( $comment );
						if ( 'approved' !== $c_status ) {
							$is_valid = function_exists( 'current_user_can' ) && current_user_can( 'moderate_comments' );
						}
					}
				}
				break;
		}

		return (bool) apply_filters( 'flavor_like_validate_target_entity', $is_valid, $item_type, $item_id );
	}
}