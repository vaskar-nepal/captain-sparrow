<?php

/**
 * The main template file
 *
 * This is the most generic template file in a WordPress theme
 * and one of the two required files for a theme (the other being style.css).
 * It is used to display a page when nothing more specific matches a query.
 * E.g., it puts together the home page when no `home.php` file exists.
 *
 * @link https://developer.wordpress.org/themes/basics/template-hierarchy/
 *
 * @package blindspot
 */

get_header();
?>
<?php
if (have_posts()) {

	if (is_home() && ! is_front_page()) :
?>
		<header>
			<h2><?php single_post_title(); ?></h2>
		</header><!-- .entry-header -->
<?php
	endif;

	// Load posts loop.
	while (have_posts()) {
		the_post();
		get_template_part('template-parts/content/content');
	}

	// Previous/next page navigation.
	ss_the_posts_navigation();
} else {

	// If no content, include the "No posts found" template.
	get_template_part('template-parts/content/content', 'none');
}
?>
<?php
get_footer();
